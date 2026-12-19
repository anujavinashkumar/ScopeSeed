pdf.output(str(OUT))
doc=fitz.open(OUT)
info={'file':str(OUT),'pages':len(doc),'page_word_counts':[len(p.get_text().split()) for p in doc],'images':sum(len(p.get_images()) for p in doc)}
(ROOT/'docs/pdf-build/verification.json').write_text(json.dumps(info,indent=2),encoding='utf-8')
for i in [0,1,2,5,6,len(doc)-1]:doc[i].get_pixmap(matrix=fitz.Matrix(1,1)).save(str(ROOT/f'docs/pdf-build/branded-page-{i+1:02d}.png'))
print(json.dumps(info,indent=2))



