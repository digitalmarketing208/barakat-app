"""Head movement script (the same for every person) and the pinhole camera, in mm. Pure numpy: used by the renderer, the phone simulator and the scorer.
Head axes: x = image right (not mirrored), y = up, z = towards the camera; origin = midway between the pupils when still."""
import numpy as np, math
DUR = 26.0
SEG = [('still', 0, 4), ('turn', 4, 9), ('nod', 9, 12), ('tilt', 12, 15), ('closer', 15, 19), ('leave', 19, 22.5), ('cover', 22.5, 26)]
PIVOT = np.array([0., -75., -95.])      # top of the neck: the head turns about this point
CAM_DROP = 0.09                          # the phone is held a little below the eyes (rad)
def seg(t):
    for n, a, b in SEG:
        if a <= t < b: return n
    return SEG[-1][0]
def ss(a, b, t):
    u = min(1., max(0., (t - a) / (b - a))); return u * u * (3 - 2 * u)
def pose(t):
    """yaw, pitch, roll (deg), shift x/y (mm), distance (mm), hand (0..1 mouth/cheek, 1..2 up over one eye)"""
    y = p = r = 0.; d = 420.; sx = sy = 0.; hand = 0.
    y += 0.5 * math.sin(1.1 * t) + 0.25 * math.sin(2.7 * t + 1); p += 0.4 * math.sin(0.9 * t + 2); r += 0.25 * math.sin(0.7 * t)
    sx += 1.2 * math.sin(0.8 * t); sy += 0.8 * math.sin(1.3 * t + .5)
    w = lambda a, b: math.sin(2 * math.pi * (t - a) / (b - a)) * ss(a, a + .4, t) * (1 - ss(b - .4, b, t)) if a <= t <= b else 0.
    y += 32 * w(4, 9); p += 16 * w(9, 12); r += 17 * w(12, 15)
    d += 180 * ss(15, 16.2, t) - 340 * ss(16.4, 18, t) + 160 * ss(18.2, 19, t)      # 42 -> 60 -> 26 -> 42 cm
    sx += 330 * (ss(19.2, 19.9, t) - ss(21.0, 21.7, t)); y += 12 * (ss(19.2, 19.5, t) - ss(19.7, 19.9, t))
    hand = ss(22.8, 23.3, t) + ss(24.2, 24.6, t) - 2 * ss(25.4, 25.9, t)
    return dict(yaw=y, pitch=p, roll=r, sx=sx, sy=sy, dist=d, hand=hand)
def rot(yaw, pitch, roll):
    y, p, r = map(math.radians, (yaw, pitch, roll))
    Ry = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    Rx = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]])
    Rz = np.array([[math.cos(r), -math.sin(r), 0], [math.sin(r), math.cos(r), 0], [0, 0, 1]])
    return Rz @ Rx @ Ry
def head_world(P, q, still=None):
    """head point (mm, head axes) -> world, for pose q. (pitch: + = the rig's convention)"""
    R = rot(q['yaw'], q['pitch'], q['roll'])
    return (np.atleast_2d(P) - PIVOT) @ R.T + PIVOT + [q['sx'], q['sy'], 0]
def cam_axes(q):
    c, s = math.cos(CAM_DROP), math.sin(CAM_DROP)
    pos = np.array([0, -s, c]) * q['dist']
    return pos, np.array([[1, 0, 0], [0, c, s], [0, -s, c]])     # rows: camera right, up, back
def to_cam(W, q):
    pos, A = cam_axes(q); return (np.atleast_2d(W) - pos) @ A.T
def project(W, q, f=1.):
    """world mm -> normalised image coords (x right, y DOWN), times focal f"""
    C = to_cam(W, q); return np.stack([f * C[:, 0] / -C[:, 2], -f * C[:, 1] / -C[:, 2]], 1)
