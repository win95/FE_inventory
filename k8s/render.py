#!/usr/bin/env python3
"""Render k8s/ manifests thanh 1 file duy nhat: k8s/all.yaml.

Doc: kustomization.yaml (thu tu resources) -> all.yaml (single-file apply).

Su dung:
    python3 k8s/render.py            # chay tu repo root
    kubectl apply -f k8s/all.yaml    # sau khi da chuan bi xong (xem header all.yaml)

Quy tac:
- Doc thu tu `resources:` trong kustomization.yaml; Namespace luon dung dau.
- BO QUA `secret.yaml` (chi la TEMPLATE placeholder CHANGE_ME_*) va
  `job-seed.yaml` neu gap (FE khong co file nay — skip tuong minh cho an toan).
- Voi moi document kind != Namespace: neu thieu `metadata.namespace`
  thi chen namespace (mac dinh `awing`, lay tu truong `namespace:` trong
  kustomization.yaml); neu da co thi giu nguyen.
- Idempotent: chay lai cho ra file giong het (chi phu thuoc vao manifest goc).
- Tu verify: parse lai output bang yaml.safe_load_all; fail neu output
  khong hop le, thieu namespace, hoac con chuoi cam (CHANGE_ME_,
  registry.example.com, job-seed).

KHONG sua tay k8s/all.yaml — sua manifest goc roi chay lai script nay.
Chi dung python stdlib + pyyaml (khong can kubectl/kustomize).
"""

import hashlib
import sys
from pathlib import Path

import yaml

K8S_DIR = Path(__file__).resolve().parent
KUSTOMIZATION = K8S_DIR / "kustomization.yaml"
OUTPUT = K8S_DIR / "all.yaml"

# File khong bao gio render vao all.yaml.
SKIP_FILES = {"secret.yaml", "job-seed.yaml"}

# Chuoi cam xuat hien trong all.yaml (placeholder / sai registry / job seed).
FORBIDDEN_STRINGS = ("CHANGE_ME_", "registry.example.com", "job-seed")

HEADER = """\
# GENERATED FILE — KHONG SUA TAY.
# Sinh tu cac manifest goc trong k8s/ bang:
#     python3 k8s/render.py
# Sua manifest goc roi chay lai script de cap nhat file nay.
#
# TRUOC KHI `kubectl apply -f k8s/all.yaml`:
# - Secret that `fe-secret` tao RIENG bang `kubectl create secret`
#   (xem huong dan trong k8s/secret.yaml) — file nay KHONG chua Secret.
# - cert-manager da CAI trong cluster + ClusterIssuer `letsencrypt-prod`
#   da tao (Ingress dung annotation nay).
# - Image `registry.awing.vn/awing-dev/pmo-web-fe` /
#   `registry.awing.vn/awing-dev/pmo-web-strapi`, tag `$BUILD_NUMBER`,
#   phai TON TAI (build + push truoc khi apply; CI thay `$BUILD_NUMBER`
#   bang so that sau khi render).
# - Secret `registry-dev-secret` tao RIENG bang `kubectl create secret
#   docker-registry` (server registry.awing.vn, namespace awing) —
#   pod keo image qua imagePullSecrets nay.
# - DNS: awing.cloud + cms.awing.cloud tro ve IP public cua Ingress controller.
#
"""


def load_kustomization() -> tuple[str, list[str]]:
    """Tra ve (namespace, danh sach resources theo thu tu)."""
    with open(KUSTOMIZATION, encoding="utf-8") as f:
        kust = yaml.safe_load(f)
    namespace = (kust or {}).get("namespace") or "awing"
    resources = (kust or {}).get("resources") or []
    if not resources:
        raise SystemExit(f"{KUSTOMIZATION}: khong co resources nao.")
    return namespace, [str(r) for r in resources]


def load_documents(resources: list[str]) -> list[dict]:
    """Load moi file resource (bo qua SKIP_FILES), giu du document + thu tu."""
    docs: list[dict] = []
    for rel in resources:
        name = Path(rel).name
        if name in SKIP_FILES:
            print(f"skip: {rel} (khong render vao all.yaml)")
            continue
        path = K8S_DIR / rel
        if not path.is_file():
            raise SystemExit(f"resource khong ton tai: {path}")
        with open(path, encoding="utf-8") as f:
            for doc in yaml.safe_load_all(f):
                if doc is None:
                    continue
                docs.append(doc)
    return docs


def ensure_namespace(docs: list[dict], namespace: str) -> list[str]:
    """Chen namespace cho doc thieu; tra ve log cac doc da chen."""
    inserted: list[str] = []
    for doc in docs:
        if not isinstance(doc, dict):
            continue
        kind = doc.get("kind")
        if kind == "Namespace":
            continue  # cluster-scoped, khong co namespace
        metadata = doc.setdefault("metadata", {})
        if not isinstance(metadata, dict):
            continue
        if not metadata.get("namespace"):
            metadata["namespace"] = namespace
            inserted.append(f"{kind}/{metadata.get('name')}")
    return inserted


def render(docs: list[dict]) -> str:
    """Namespace dung dau, cac doc con lai giu nguyen thu tu goc."""
    namespaces = [d for d in docs if isinstance(d, dict) and d.get("kind") == "Namespace"]
    others = [d for d in docs if not (isinstance(d, dict) and d.get("kind") == "Namespace")]
    ordered = namespaces + others
    parts = [HEADER.rstrip("\n")]
    for doc in ordered:
        parts.append("---\n" + yaml.safe_dump(doc, default_flow_style=False,
                                              sort_keys=False, allow_unicode=True,
                                              width=100).rstrip("\n"))
    return "\n".join(parts) + "\n"


def verify_output(text: str, expected_count: int) -> None:
    """Parse lai output + kiem tra namespace + chuoi cam."""
    docs = [d for d in yaml.safe_load_all(text) if d is not None]
    if len(docs) != expected_count:
        raise SystemExit(
            f"verify FAIL: parse duoc {len(docs)} document, ky vong {expected_count}."
        )
    for doc in docs:
        if not isinstance(doc, dict):
            raise SystemExit(f"verify FAIL: document khong phai mapping: {doc!r}")
        kind = doc.get("kind")
        if kind in (None, "Namespace", "Kustomization"):
            continue
        ns = (doc.get("metadata") or {}).get("namespace")
        if not ns:
            raise SystemExit(
                f"verify FAIL: {kind}/{doc.get('metadata', {}).get('name')} thieu namespace."
            )
    for bad in FORBIDDEN_STRINGS:
        if bad in text:
            raise SystemExit(f"verify FAIL: all.yaml con chuoi cam: {bad!r}")
    print(f"verify OK: {len(docs)} document, parse hop le, khong chuoi cam.")


def main() -> int:
    namespace, resources = load_kustomization()
    docs = load_documents(resources)
    inserted = ensure_namespace(docs, namespace)
    text = render(docs)
    verify_output(text, len(docs))
    OUTPUT.write_text(text, encoding="utf-8")
    sha = hashlib.sha256(text.encode("utf-8")).hexdigest()
    kinds = [f"{d.get('kind')}/{d.get('metadata', {}).get('name')}" for d in docs]
    print(f"wrote {OUTPUT} ({len(docs)} document, sha256={sha})")
    for k in kinds:
        print(f"  - {k}")
    if inserted:
        print("namespace da chen:")
        for i in inserted:
            print(f"  + {i}")
    else:
        print("namespace: tat ca resource da co san, khong can chen.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
