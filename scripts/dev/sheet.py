"""Puts pictures side by side: python scripts/dev/sheet.py <out.jpg> <row height> <max width> <pictures...>   (needs Pillow)"""
import sys
from PIL import Image
out,h,maxw,*fs=sys.argv[1:]; h=int(h); maxw=int(maxw); I=[Image.open(f).convert('RGB') for f in fs]; I=[i.resize((round(i.width*h/i.height),h),Image.LANCZOS) for i in I]
rows=[[]]; w=0
for i in I:
    if w+i.width>maxw and rows[-1]: rows.append([]); w=0
    rows[-1].append(i); w+=i.width+8
s=Image.new('RGB',(maxw,(h+8)*len(rows)),'#a33')
for r,row in enumerate(rows):
    x=0
    for i in row: s.paste(i,(x,r*(h+8))); x+=i.width+8
s.save(out,quality=88)
