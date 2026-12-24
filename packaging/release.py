from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from hashlib import sha256
root=Path(__file__).resolve().parent.parent
target=root.parent/'共研AI-v1.1-完整交付.zip'
def clean(path):
    rel=path.relative_to(root)
    if any(p.startswith('.') and p not in ('.env.example','.gitignore') or p in ('node_modules','data','__pycache__') for p in rel.parts): return False
    if 'v1.0-' in path.name: return False
    if path.is_symlink() or not path.is_file(): return False
    if path.suffix in ('.p12','.keystore','.jks','.pass','.tmp','.pem','.key'): return False
    return True
bundle=root/'安装包'
(bundle/'SHA256.txt').write_text(''.join(sha256(path.read_bytes()).hexdigest()+'  '+path.name+'\n' for path in sorted(bundle.iterdir()) if clean(path) and path.suffix!='.txt'))
with ZipFile(target,'w',ZIP_DEFLATED,compresslevel=6) as archive:
    for path in sorted(root.rglob('*')):
        if clean(path):
            archive.write(path,Path(root.name)/path.relative_to(root))
with ZipFile(target) as archive:
    assert not archive.testzip()
    assert all('/data/' not in k and not k.endswith('/.env') for k in archive.namelist())
    assert len([k for k in archive.namelist() if k.endswith('.pdf')])==5
    print(target,len(archive.namelist()),target.stat().st_size)
