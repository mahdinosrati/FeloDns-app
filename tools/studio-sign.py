"""Sign only the trusted build job's APK. Keep the Studio root separate from FeloDns."""
import base64
import datetime
import hashlib
import os
from pathlib import Path
import subprocess
import tempfile
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.x509.oid import NameOID

package = os.environ["APP_ID"]
publisher = os.environ["PUBLISHER_ID"]
master = base64.b64decode(os.environ.pop("STUDIO_ROOT"), validate=True)
if len(master) != 32 or not publisher.isdecimal():
    raise ValueError("Invalid Studio configuration")
context = ("FeloDns-Studio/android/v1/" + publisher + "/" + package).encode()
# Stable per-project signing identity. Changing the certificate bytes breaks Android updates.
seed = HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=context).derive(master)
key = ec.derive_private_key(int.from_bytes(seed, "big"), ec.SECP256R1())
name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Studio " + publisher)])
certificate = (x509.CertificateBuilder().subject_name(name).issuer_name(name)
    .public_key(key.public_key()).serial_number(int.from_bytes(hashlib.sha256(context).digest()[:16], "big"))
    .not_valid_before(datetime.datetime(2025, 1, 1, tzinfo=datetime.timezone.utc))
    .not_valid_after(datetime.datetime(2075, 1, 1, tzinfo=datetime.timezone.utc))
    .sign(key, hashes.SHA256(), ecdsa_deterministic=True))
signer = os.environ["SIGNER"]
with tempfile.TemporaryDirectory() as tmp:
    private = Path(tmp, "studio.pk8")
    cert = Path(tmp, "studio.der")
    private.write_bytes(key.private_bytes(serialization.Encoding.DER,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
    cert.write_bytes(certificate.public_bytes(serialization.Encoding.DER))
    output = "signed/" + os.environ["APP_NAME"] + "-" + os.environ["APP_ARCH"].lower() + ".apk"
    subprocess.run([signer,"sign","--key",private,"--cert",cert,"--v4-signing-enabled","false","--out",output,"input.apk"],check=True)
    subprocess.run([signer,"verify","--verbose","--print-certs",output],check=True)
    print("Signing certificate SHA-256",certificate.fingerprint(hashes.SHA256()).hex())
