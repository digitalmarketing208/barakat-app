package expo.modules.barakatfacemesh

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarker
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.InputStream
import kotlin.math.hypot
import kotlin.math.max

/**
 * MediaPipe Face Landmarker (IMAGE mode) for the try-on: 478 landmarks including the 10 iris points, so the app can
 * measure the face in millimetres (iris ~11.7 mm) instead of assuming a 63 mm PD. Runs on stills (camera captures or
 * the bundled test photos); live tracking stays on ML Kit. Nothing leaves the phone.
 */
class BarakatFaceMeshModule : Module() {
  private var landmarker: FaceLandmarker? = null

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  @Synchronized
  private fun get(): FaceLandmarker {
    landmarker?.let { return it }
    val options = FaceLandmarker.FaceLandmarkerOptions.builder()
      .setBaseOptions(BaseOptions.builder().setModelAssetPath("face_landmarker.task").build())
      .setRunningMode(RunningMode.IMAGE)
      .setNumFaces(1)
      .setMinFaceDetectionConfidence(0.5f)
      .setMinFacePresenceConfidence(0.5f)
      .setOutputFaceBlendshapes(false)
      .setOutputFacialTransformationMatrixes(false)
      .build()
    return FaceLandmarker.createFromOptions(context, options).also { landmarker = it }
  }

  private fun open(uri: String): InputStream = when {
    uri.startsWith("content://") -> context.contentResolver.openInputStream(Uri.parse(uri)) ?: error("cannot open $uri")
    uri.startsWith("file://") -> File(Uri.parse(uri).path!!).inputStream()
    uri.startsWith("asset:/") -> context.assets.open(uri.removePrefix("asset:/").trimStart('/'))
    uri.startsWith("/") -> File(uri).inputStream()
    else -> error("unsupported uri $uri")
  }

  private fun decode(uri: String): Pair<Bitmap, Double?> {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open(uri).use { BitmapFactory.decodeStream(it, null, bounds) }
    var sample = 1
    while (max(bounds.outWidth, bounds.outHeight) / sample > 1600) sample *= 2
    val raw = open(uri).use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample; inPreferredConfig = Bitmap.Config.ARGB_8888 }) }
      ?: error("cannot decode $uri")
    var orientation = ExifInterface.ORIENTATION_NORMAL
    var f35 = 0
    try {
      open(uri).use { s -> val e = ExifInterface(s); orientation = e.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL); f35 = e.getAttributeInt(ExifInterface.TAG_FOCAL_LENGTH_IN_35MM_FILM, 0) }
    } catch (_: Throwable) { /* no EXIF: PNG, screenshots */ }
    val m = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> m.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> m.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> m.postRotate(270f)
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> m.postScale(-1f, 1f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> m.postScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> { m.postRotate(90f); m.postScale(-1f, 1f) }
      ExifInterface.ORIENTATION_TRANSVERSE -> { m.postRotate(270f); m.postScale(-1f, 1f) }
    }
    val bmp = if (m.isIdentity) raw else Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, m, true)
    // 35 mm-equivalent focal length is defined on the 43.27 mm full-frame diagonal
    val focalPx = if (f35 > 0) f35 / 43.27 * hypot(bmp.width.toDouble(), bmp.height.toDouble()) else null
    return bmp to focalPx
  }

  override fun definition() = ModuleDefinition {
    Name("BarakatFaceMesh")

    AsyncFunction("load") {
      try { get(); mapOf("ok" to true) } catch (e: Throwable) { mapOf("ok" to false, "error" to (e.message ?: e.toString())) }
    }

    /** Landmarks in pixels of the upright image: [x0, y0, z0, x1, ...] (z in the same pixel scale, negative = nearer). */
    AsyncFunction("detect") { uri: String ->
      val (bmp, focalPx) = decode(uri)
      val res = get().detect(BitmapImageBuilder(bmp).build())
      val w = bmp.width.toDouble(); val h = bmp.height.toDouble()
      val faces = res.faceLandmarks()
      if (faces.isEmpty()) return@AsyncFunction mapOf("found" to false, "w" to w, "h" to h, "focalPx" to focalPx)
      val lm = faces[0]
      val pts = DoubleArray(lm.size * 3)
      for (i in lm.indices) { pts[i * 3] = lm[i].x() * w; pts[i * 3 + 1] = lm[i].y() * h; pts[i * 3 + 2] = lm[i].z() * w }
      mapOf("found" to true, "w" to w, "h" to h, "focalPx" to focalPx, "count" to lm.size, "points" to pts)
    }

    /** Bundled test photos (test build only uses them): copied to the cache so the UI can show them. */
    AsyncFunction("testPhotos") {
      val names = context.assets.list("tryon-test")?.sorted() ?: emptyList()
      val dir = File(context.cacheDir, "tryon-test").apply { mkdirs() }
      names.map { n ->
        val out = File(dir, n)
        if (!out.exists()) context.assets.open("tryon-test/$n").use { i -> out.outputStream().use { o -> i.copyTo(o) } }
        mapOf("name" to n.substringBeforeLast('.'), "uri" to "file://${out.absolutePath}")
      }
    }

    OnDestroy { landmarker?.close(); landmarker = null }
  }
}
