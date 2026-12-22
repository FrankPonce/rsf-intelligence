import sys, zipfile, re
sys.stdout.reconfigure(encoding='utf-8')
z=zipfile.ZipFile(sys.argv[1])
for n in sorted(z.namelist()):
    if re.match(r'(ppt/slides/slide\d+|ppt/notesSlides/.*|word/document)\.xml$',n):
        x=z.read(n).decode('utf8')
        print('##',n)
        for p in re.split(r'</(?:a|w):p>',x):
            t=''.join(re.findall(r'<(?:a|w):t[^>]*>([^<]*)<',p))
            if t.strip(): print(t)
