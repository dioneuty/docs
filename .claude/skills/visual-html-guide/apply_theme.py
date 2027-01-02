"""theme.css / theme.js 를 HTML 에 끼워 넣는다(다시 실행하면 교체). 인자가 없으면 저장소 루트 *.html 과 template.html.
index.html 은 index.css 도 함께 넣는다."""
import glob, io, os, re, sys
H = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(H, '..', '..', '..'))
JA = 'Meiryo,"Noto Sans JP","Yu Gothic",'

def read(p):
    return io.open(p, encoding='utf-8', newline='').read()

files = sys.argv[1:] or sorted(glob.glob(os.path.join(ROOT, '*.html'))) + [os.path.join(H, 'template.html')]
for p in files:
    t = read(p)
    if 'id="themeBtn"' not in t:
        print('건너뜀(공통 틀이 아님):', os.path.basename(p))
        continue
    nl = '\r\n' if '\r\n' in t else '\n'
    t = re.sub(r'<style id="dg-theme">.*?</style>\r?\n', '', t, flags=re.S)
    t = re.sub(r'<script id="dg-theme-js">.*?</script>\r?\n', '', t, flags=re.S)
    css = read(os.path.join(H, 'theme.css')).replace('\r\n', '\n')
    if 'Meiryo' in t:  # 일본어 페이지는 일본어 글꼴을 한글 글꼴보다 앞에
        css = css.replace('"Noto Sans KR",', JA + '"Noto Sans KR",')
    if os.path.basename(p) == 'index.html':
        css += read(os.path.join(H, 'index.css')).replace('\r\n', '\n')
    js = read(os.path.join(H, 'theme.js')).replace('\r\n', '\n')
    style = ('<style id="dg-theme">\n' + css + '</style>\n').replace('\n', nl)
    script = ('<script id="dg-theme-js">\n' + js + '</script>\n').replace('\n', nl)
    head = t.index('</head>')
    t = t[:head] + style + t[head:]
    end = t.rindex('</body>')
    t = t[:end] + script + t[end:]
    io.open(p, 'w', encoding='utf-8', newline='').write(t)
    print('적용:', os.path.basename(p))
