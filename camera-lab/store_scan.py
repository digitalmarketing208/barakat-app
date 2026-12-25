"""Finds AI model photos on the store products (contact sheet for a human check)."""
import json,sys,urllib.request,cv2,numpy as np,re,os
import mediapipe as mp
from mediapipe.tasks.python import vision,BaseOptions
