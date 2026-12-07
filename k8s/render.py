#!/usr/bin/env python3
"""Render k8s/ manifests thanh 2 bundle single-file: all-prod.yaml +
all-staging.yaml (1 file moi truong, deploy K8s chi ho tro 1 file).

Su dung:
    python3 k8s/render.py                    # render CA 2 bien the
    python3 k8s/render.py --env prod         # chi production
    python3 k8s/render.py --env staging      # chi staging
    kubectl apply -f k8s/all-prod.yaml       # production
    kubectl apply -f k8s/all-staging.yaml    # staging

Doc: kustomization.yaml (thu tu resources) -> bundle (single-file apply).

Moi truong (quyet dinh 2026-12-04, xem ke-hoach-deploy-2-moi-truong.md):
- CA 2 env dung CHUNG namespace `pmo` (lay tu kustomization.yaml),
  KHAC CLUSTER — khong co namespace rieng cho staging.
- Chi khac nhau: host/domain + gia tri config chua hostname (xem
  HOST_OVERRIDES ben duoi). Ten TLS secret giu nguyen ca 2 env (khac
  cluster nen khong dung ten); ingressClassName `haproxy` ca 2 env.
- Prod: awing.cloud + cms.awing.cloud (frontend-tls / cms-tls).
- Staging: home.awifi.vn + cms.awifi.vn — apex awifi.vn KHONG dung
  truc tiep, moi thu qua subdomain.
- CI deploy nhanh `master` cho CA 2 env (TAM THOI — sau nay doi nhanh
  staging rieng; xem plan 2 moi truong).

Quy tac (giu tu ban cu):
- Doc thu tu `resources:` trong kustomization.yaml; Namespace luon dung dau.
- BO QUA `secret.yaml` (chi la TEMPLATE placeholder CHANGE_ME_*) va
  `job-seed.yaml` neu gap (FE khong co file nay — skip tuong minh cho an toan).
- Voi moi document kind != Namespace: neu thieu `metadata.namespace`
  thi chen namespace (mac dinh `pmo`, lay tu truong `namespace:` trong
  kustomization.yaml); neu da co thi giu nguyen.
- Idempotent: chay lai cho ra file giong het (chi phu thuoc vao manifest goc).
- Tu verify: parse lai output bang yaml.safe_load_all; fail neu output
  khong hop le, thieu namespace, hoac con chuoi cam (CHANGE_ME_,
  registry.example.com, job-seed). Verify them theo env: prod khong
  duoc co host awifi.vn; staging khong duoc co host awing.cloud.

KHONG sua tay k8s/all-*.yaml — sua manifest goc roi chay lai script nay.
Chi dung python stdlib + pyyaml (khong can kubectl/kustomize).
"""

import argparse
import copy
import hashlib
import sys
from pathlib import Path

import yaml

K8S_DIR = Path(__file__).resolve().parent
KUSTOMIZATION = K8S_DIR / "kustomization.yaml"
LEGACY_OUTPUT = K8S_DIR / "all.yaml"

# File khong bao gio render vao bundle.
SKIP_FILES = {"secret.yaml", "job-seed.yaml"}

# Chuoi cam xuat hien trong bundle (placeholder / sai registry / job seed).
FORBIDDEN_STRINGS = ("CHANGE_ME_", "registry.example.com", "job-seed")

# Host prod -> staging. Thu tu thay the: dai truoc (tranh `cms.awing.cloud`
# bi thay thanh `cms.home.awifi.vn` khi thay `awing.cloud` truoc).
# Chi thay chuoi `*.awing.cloud` — registry.awing.vn / awing.vn (brand,
# email) KHONG doi. Chi co trong bundle staging; prod giu nguyen manifest.
HOST_OVERRIDES = (
    ("no-reply@awing.cloud", "no-reply@awifi.vn"),
    ("auth.awing.cloud", "auth.awifi.vn"),
    ("cms.awing.cloud", "cms.awifi.vn"),
    ("api.awing.cloud", "api.awifi.vn"),
    ("awing.cloud", "home.awifi.vn"),
)

# So PVC/volumeClaimTemplate moi repo (de verify storageClassName).
EXPECTED_PVC_COUNT = 3  # strapi-uploads + postgres-data + redis-data

HEADER_TEMPLATE = """\
# GENERATED FILE — KHONG SUA TAY.
# Sinh tu cac manifest goc trong k8s/ bang:
#     python3 k8s/render.py [--env prod|staging|all]
# Sua manifest goc roi chay lai script de cap nhat file nay.
#
# BIEN THE: {env_label} — namespace `pmo` (chung ca 2 env, khac cluster).
#
# TRUOC KHI `kubectl apply -f k8s/{bundle}`:
# - Secret that `fe-secret` tao RIENG bang `kubectl create secret`
#   (xem huong dan trong k8s/secret.yaml) — file nay KHONG chua Secret.
# - cert-manager da CAI trong cluster + ClusterIssuer `letsencrypt-prod`
#   da tao (Ingress dung annotation nay).
# - Image FE `registry.awing.vn/awing-dev/pmo-web-fe`, tag `$BUILD_NUMBER`,
#   phai TON TAI (build + push truoc khi apply; CI thay `$BUILD_NUMBER`
#   bang so that sau khi render). Image Strapi
#   `registry.awing.vn/awing-dev/pmo-web-strapi:r2` do workflow
#   build-strapi-image build + push tu dong (tag `r2` = ban moi nhat tu r2).
# - Secret `registry-dev-secret` tao RIENG bang `kubectl create secret
#   docker-registry` (server registry.awing.vn, namespace pmo) —
#   pod keo image qua imagePullSecrets nay.
# - DNS: awing.cloud + cms.awing.cloud tro ve IP public cua Ingress controller.
#
"""


def load_kustomization() -> tuple[str, list[str]]:
    """Tra ve (namespace, danh sach resources theo thu tu)."""
    with open(KUSTOMIZATION, encoding="utf-8") as f:
        kust = yaml.safe_load(f)
    namespace = (kust or {}).get("namespace") or "pmo"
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
            print(f"skip: {rel} (khong render vao bundle)")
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


def replace_hosts(value, overrides) -> object:
    """Thay chuoi host prod -> staging (de quy dict/list/str)."""
    if isinstance(value, str):
        for old, new in overrides:
            if old in value:
                value = value.replace(old, new)
        return value
    if isinstance(value, dict):
        return {k: replace_hosts(v, overrides) for k, v in value.items()}
    if isinstance(value, list):
        return [replace_hosts(v, overrides) for v in value]
    return value


def render(docs: list[dict], header: str) -> str:
    """Namespace dung dau, cac doc con lai giu nguyen thu tu goc."""
    namespaces = [d for d in docs if isinstance(d, dict) and d.get("kind") == "Namespace"]
    others = [d for d in docs if not (isinstance(d, dict) and d.get("kind") == "Namespace")]
    ordered = namespaces + others
    parts = [header.rstrip("\n")]
    for doc in ordered:
        parts.append("---\n" + yaml.safe_dump(doc, default_flow_style=False,
                                              sort_keys=False, allow_unicode=True,
                                              width=100).rstrip("\n"))
    return "\n".join(parts) + "\n"


def verify_output(text: str, expected_count: int, env: str) -> None:
    """Parse lai output + kiem tra namespace + chuoi cam + host theo env."""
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
        if ns != "pmo":
            raise SystemExit(
                f"verify FAIL: {kind}/{doc.get('metadata', {}).get('name')} "
                f"namespace={ns!r}, ky vong 'pmo'."
            )
    if "namespace: awing" in text:
        raise SystemExit("verify FAIL: bundle con `namespace: awing`.")
    for bad in FORBIDDEN_STRINGS:
        if bad in text:
            raise SystemExit(f"verify FAIL: bundle con chuoi cam: {bad!r}")
    sc_count = text.count("storageClassName: csi-cephfs-sc")
    if sc_count != EXPECTED_PVC_COUNT:
        raise SystemExit(
            f"verify FAIL: storageClassName csi-cephfs-sc xuat hien {sc_count} lan, "
            f"ky vong {EXPECTED_PVC_COUNT} (moi PVC/VCT)."
        )
    if env == "prod":
        if "awifi.vn" in text:
            raise SystemExit("verify FAIL: bundle prod lan host awifi.vn.")
    else:  # staging
        if "awing.cloud" in text:
            raise SystemExit("verify FAIL: bundle staging lan host awing.cloud.")
    print(f"verify OK: {len(docs)} document, namespace pmo, "
          f"storageClass csi-cephfs-sc x{sc_count}, khong chuoi cam.")


def build_bundle(docs: list[dict], namespace: str, env: str) -> Path:
    """Render 1 bien the (prod|staging), ghi file, tra ve duong dan."""
    env_docs = copy.deepcopy(docs)
    if env == "staging":
        env_docs = [replace_hosts(d, HOST_OVERRIDES) for d in env_docs]
    inserted = ensure_namespace(env_docs, namespace)
    label = "PRODUCTION (awing.cloud)" if env == "prod" else "STAGING (home.awifi.vn)"
    bundle = f"all-{env}.yaml"
    header = HEADER_TEMPLATE.format(env_label=label, bundle=bundle)
    if env == "staging":
        header = replace_hosts(header, HOST_OVERRIDES)
    text = render(env_docs, header)
    verify_output(text, len(env_docs), env)
    out = K8S_DIR / bundle
    out.write_text(text, encoding="utf-8")
    sha = hashlib.sha256(text.encode("utf-8")).hexdigest()
    kinds = [f"{d.get('kind')}/{d.get('metadata', {}).get('name')}" for d in env_docs]
    print(f"wrote {out} ({len(env_docs)} document, sha256={sha})")
    for k in kinds:
        print(f"  - {k}")
    if inserted:
        print("namespace da chen:")
        for i in inserted:
            print(f"  + {i}")
    else:
        print("namespace: tat ca resource da co san, khong can chen.")
    return out


def main() -> int:
    parser = argparse.ArgumentParser(description="Render k8s bundles theo env.")
    parser.add_argument("--env", choices=["prod", "staging", "all"], default="all",
                        help="bien the can render (mac dinh: ca 2)")
    args = parser.parse_args()
    envs = ["prod", "staging"] if args.env == "all" else [args.env]
    namespace, resources = load_kustomization()
    docs = load_documents(resources)
    for env in envs:
        print(f"== env: {env} ==")
        build_bundle(docs, namespace, env)
    if LEGACY_OUTPUT.is_file():
        print(f"LUU Y: {LEGACY_OUTPUT} (ban prod cu) da thay bang "
              f"all-prod.yaml / all-staging.yaml — xoa file cu.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
