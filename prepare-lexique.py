"""Projection de Lexique 3.83 (New, Pallier et coll., CC BY-SA 4.0).
https://www.lexique.org/databases/Lexique383/
https://creativecommons.org/licenses/by-sa/4.0/
"""
from pathlib import Path
import gzip, hashlib, unicodedata
data = Path('Lexique383.tsv').read_bytes()
print('SHA256', hashlib.sha256(data).hexdigest())
rows = unicodedata.normalize('NFC',data.decode('utf-8-sig')).splitlines()
print(rows[0][:130])
result = set()
for row in rows[1:]:
    form, phon, lemma, pos, gender, number = row.split('\t')[:6]
    if not form or not phon:
        continue
    if form in 'cheval chevaux actrice acteur boulangère chien chienne beaux belle belles beau femme monsieur oignon dent dans allons ballon vieil vieille veuf veuve oeufs yeux travaux heureuse chanteuse lionne'.split():
        print('LEX', form, phon, lemma, pos, gender, number)
    family = pos + ':' + lemma if lemma and pos in ('ADJ','NOM','ADJ:num','ADJ:ind') else ''
    result.add('\t'.join([form,phon,family,gender+number]))
assert len(result)>120000
payload = '\n'.join(sorted(result)).encode()
blob = gzip.compress(payload,compresslevel=9,mtime=0)
print('LEXICON',len(result),len(blob))
Path('web/lexique383.gz').write_bytes(blob)
