"""Projection de Lexique 3.83 (New, Pallier et coll., CC BY-SA 4.0).
https://www.lexique.org/databases/Lexique383/
https://creativecommons.org/licenses/by-sa/4.0/
"""
from pathlib import Path
import gzip, hashlib, unicodedata
data = Path('Lexique383.tsv').read_bytes()
if hashlib.sha256(data).hexdigest() != '637ba37a767a66679c48371d673ece50cbf541b49a4e40e598963d4f3fbce52b':
    raise ValueError('Version de Lexique 3.83 inattendue')
rows = unicodedata.normalize('NFC',data.decode('utf-8-sig')).splitlines()
print(rows[0][:130])
result = set()
for row in rows[1:]:
    form, phon, lemma, pos, gender, number = row.split('\t')[:6]
    if not form or not phon:
        continue
    family = pos + ':' + lemma if lemma and pos in ('ADJ','NOM','ADJ:num','ADJ:ind') else ''
    result.add('\t'.join([form,phon,family,gender+number]))
assert len(result)>120000
payload = '\n'.join(sorted(result)).encode()
blob = gzip.compress(payload,compresslevel=9,mtime=0)
print('LEXICON',len(result),len(blob))
Path('web/lexique383.gz').write_bytes(blob)
