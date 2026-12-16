"""Recorta cada jogador (WebP com transparência) da cintura para cima. Entrada: /tmp/cut-full, saída: src/assets/cutouts."""
import glob,os,numpy as np
from PIL import Image
import mediapipe as mp
from mediapipe.tasks import python as mpp
from mediapipe.tasks.python import vision
opts=vision.PoseLandmarkerOptions(base_options=mpp.BaseOptions(model_asset_path='/tmp/pose.task'),num_poses=1)
det=vision.PoseLandmarker.create_from_options(opts)
rep=[]
for f in sorted(glob.glob('/tmp/cut-full/*.webp')):
    slug=os.path.basename(f)[:-5]
    im=Image.open(f).convert('RGBA');a=np.array(im)[:,:,3]
    ys,xs=np.where(a>40);top,bot,left,right=ys.min(),ys.max(),xs.min(),xs.max()
    rgb=Image.new('RGB',im.size,(128,128,128));rgb.paste(im,mask=im.split()[3])
    res=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.array(rgb)))
    cut=None;how='pose'
    if res.pose_landmarks:
        L=res.pose_landmarks[0];hy=[L[23].y*im.height,L[24].y*im.height]
        if all(L[i].visibility>.4 for i in (23,24)): cut=int(sum(hy)/2)
    if cut is None or cut<=top+80:
        cut=int(top+(bot-top)*.55);how='aprox'
    cut=min(cut+int(.02*im.height),bot)
    pad=int(.04*im.width);x0=max(0,left-pad);x1=min(im.width,right+pad);y0=max(0,top-int(.03*im.height))
    out=im.crop((x0,y0,x1,cut));out.save(f'/home/claude/wealth-clean/src/assets/cutouts/{slug}.webp','WEBP',quality=92,method=6)
    rep.append((slug,how,out.size))
for r in rep:print(*r)
