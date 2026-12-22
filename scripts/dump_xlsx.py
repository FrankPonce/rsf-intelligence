import sys, openpyxl
sys.stdout.reconfigure(encoding='utf-8')
wb=openpyxl.load_workbook(sys.argv[1])
for ws in wb:
    print('=== SHEET',ws.title,ws.dimensions)
    for row in ws.iter_rows():
        for c in row:
            if c.value is not None: print(c.coordinate,'|',str(c.value).replace('\n',' // '))
