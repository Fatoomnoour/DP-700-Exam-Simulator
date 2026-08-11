#!/usr/bin/env python3
import json, re, subprocess, tempfile
from pathlib import Path
from PIL import Image
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
UPLOAD = Path('/workspace/scratch/e8dab0de5db9/upload')
OUT = ROOT / 'public' / 'questions'
PDFS = {'dump-n1': UPLOAD/'DP-700N1.pdf', 'dump-n2': UPLOAD/'DP-700N2.pdf', 'dump-n3': UPLOAD/'DP-700N3.pdf'}
DPI = 130
SCALE = DPI / 72

def page_lines(pdf, page, tmp):
    html = tmp / f'{pdf.stem}-{page}.html'
    subprocess.run(['pdftotext','-f',str(page),'-l',str(page),'-bbox',str(pdf),str(html)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    root = ET.parse(html).getroot()
    words=[]
    for w in root.iter():
        if w.tag.endswith('word') and w.text:
            words.append((float(w.attrib['xMin']),float(w.attrib['yMin']),float(w.attrib['xMax']),float(w.attrib['yMax']),w.text.strip()))
    rows=[]
    for word in sorted(words,key=lambda z:(z[1],z[0])):
        if not rows or abs(rows[-1][0]-word[1])>3.2: rows.append([word[1],[word]])
        else: rows[-1][1].append(word)
    return [(y,' '.join(w[4] for w in sorted(ws,key=lambda z:z[0]))) for y,ws in rows]

def render_page(pdf,page,tmp):
    prefix=tmp/f'{pdf.stem}-{page}'
    subprocess.run(['pdftoppm','-f',str(page),'-l',str(page),'-singlefile','-r',str(DPI),'-jpeg','-jpegopt','quality=86',str(pdf),str(prefix)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    return Image.open(str(prefix)+'.jpg').convert('RGB')

def marker_y(lines, number):
    pats=[rf'^QUESTION:\s*{number}\b',rf'^Question:\s*{number}\b',rf'^QUESTION\s+{number}\b',rf'^Question\s+{number}\b']
    for y,text in lines:
        if any(re.search(p,text,re.I) for p in pats): return y
    return None

def answer_y(lines,start):
    for y,text in lines:
        if y <= start+8: continue
        if re.match(r'^(Answer\(s\):|Answer:|Answers?:|[A-Z]\. See Explanation section for answer\.)',text,re.I): return y
    return None

def crop_question(pdf,q,nextq,tmp):
    start_page=int(q['pdf_page']); next_page=int(nextq['pdf_page']) if nextq else start_page
    pieces=[]
    # A question normally ends on its start page; include later pages only when the
    # next question starts later and no answer marker has appeared yet.
    max_page=max(start_page,min(next_page,start_page+4))
    for page in range(start_page,max_page+1):
        lines=page_lines(pdf,page,tmp)
        img=render_page(pdf,page,tmp)
        top=marker_y(lines,q['question_number']) if page==start_page else 20
        if top is None: top=20
        bottom=answer_y(lines,top)
        if nextq and int(nextq['pdf_page'])==page:
            ny=marker_y(lines,nextq['question_number'])
            if ny is not None and ny>top: bottom=min(bottom or ny,ny)
        if bottom is None: bottom=(img.height/SCALE)-20
        # keep a small clean margin around the source question
        y1=max(0,int((top-10)*SCALE)); y2=min(img.height,int((bottom-7)*SCALE))
        if y2-y1>45: pieces.append(img.crop((18,y1,img.width-18,y2)))
        if answer_y(lines,top) is not None: break
    if not pieces: return None
    width=max(x.width for x in pieces); height=sum(x.height for x in pieces)+10*(len(pieces)-1)
    merged=Image.new('RGB',(width,height),'white'); y=0
    for p in pieces:
        merged.paste(p,(0,y)); y+=p.height+10
    return merged

def main():
    questions=json.loads((ROOT/'app/questions.json').read_text())
    OUT.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='dp700-images-') as td:
        tmp=Path(td)
        for dump,pdf in PDFS.items():
            qs=sorted([q for q in questions if q['dump_id']==dump],key=lambda q:q['question_number'])
            target=OUT/dump; target.mkdir(exist_ok=True)
            for i,q in enumerate(qs):
                image=crop_question(pdf,q,qs[i+1] if i+1<len(qs) else None,tmp)
                if image:
                    image.save(target/f"q{q['question_number']}.jpg",'JPEG',quality=86,optimize=True,progressive=True)
                print(f"{dump}: {i+1}/{len(qs)}",flush=True)

if __name__=='__main__': main()
