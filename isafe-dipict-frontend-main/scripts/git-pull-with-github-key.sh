#!/usr/bin/env bash
# Pull latest changes using the iSafe GitHub SSH key (default: <repo>/../githubsshkey).
# After a successful pull: stop/remove the app container, rebuild the image, run a new container.
#
# Overrides:
#   ISAFE_GITHUB_KEY          path to private SSH key
#   ISAFE_DOCKER_IMAGE        image tag (default: isafe-dipict-frontend)
#   ISAFE_DOCKER_CONTAINER    container name (default: same as image)
#   ISAFE_SKIP_DOCKER=1       only git pull, no Docker steps

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
KEY="${ISAFE_GITHUB_KEY:-$(cd "${REPO_ROOT}/.." && pwd)/githubsshkey}"

DOCKER_IMAGE="${ISAFE_DOCKER_IMAGE:-isafe-dipict-frontend}"
DOCKER_CONTAINER="${ISAFE_DOCKER_CONTAINER:-${DOCKER_IMAGE}}"

if [[ ! -r "${KEY}" ]]; then
  echo "error: cannot read SSH key: ${KEY}" >&2
  echo "Set ISAFE_GITHUB_KEY to your private key path." >&2
  exit 1
fi

export GIT_SSH_COMMAND="ssh -i ${KEY} -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"

rebuild_and_run_container() {
  if [[ -n "${ISAFE_SKIP_DOCKER:-}" ]]; then
    echo "Skipping Docker (ISAFE_SKIP_DOCKER is set)."
    return 0
  fi
  echo "Stopping/removing container: ${DOCKER_CONTAINER}"
  docker rm -f "${DOCKER_CONTAINER}" 2>/dev/null || true

  echo "Building image: ${DOCKER_IMAGE}"
  docker build -t "${DOCKER_IMAGE}" "${REPO_ROOT}"

  echo "Starting container: ${DOCKER_CONTAINER}"
  docker run -d --name "${DOCKER_CONTAINER}" -p 8080:80 "${DOCKER_IMAGE}"
}

case "${1:-}" in
--test | -t)
  # GitHub returns exit 1 for successful `ssh -T`; match the banner instead.
  ssh_out="$(ssh -i "${KEY}" -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -T git@github.com 2>&1)" || true
  if echo "${ssh_out}" | grep -q "successfully authenticated"; then
    echo "${ssh_out}"
    exit 0
  fi
  echo "${ssh_out}" >&2
  exit 1
  ;;
"")
  cd "${REPO_ROOT}"
  git pull --ff-only
  rebuild_and_run_container
  ;;
*)
  echo "usage: $(basename "$0") [--test|-t]" >&2
  exit 1
  ;;
esac
