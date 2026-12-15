# [5/7] UPSTREAM IMAGE UPGRADE: Containerized SUSE KIWI Pre-Patching Pipeline
log_info "Kiwi pre-patch option ENABLED: Compiling freshly patched base ISO via containerized Kiwi..."
mkdir -p base-images kiwi-config

if [ ! -f "kiwi-config/config.xml" ]; then
  log_err "Missing kiwi-config/config.xml! Please re-export workspace bundle."
  exit 1
fi

log_info "Pulling Kiwi Builder container: {{@ kiwiContainerImage }}..."
sudo podman pull {{@ proxyEnvContainer }}{{@ kiwiContainerImage }}

log_info "Spining up Kiwi Builder compilation container..."
sudo podman run --rm --privileged \
  {{@ proxyEnvContainer }}\
  -v "$(pwd)/kiwi-config":/kiwi-input:z \
  -v "$(pwd)/base-images":/kiwi-output:z \
  {{@ kiwiContainerImage }} \
  --type iso \
  system build \
  --description /kiwi-input \
  --target /kiwi-output

# Identify generated ISO and symlink/move to baseImage
LATEST_KIWI_ISO=$(ls -t base-images/*.iso 2>/dev/null | head -n 1)
if [ -n "$LATEST_KIWI_ISO" ] && [ "$LATEST_KIWI_ISO" != "base-images/{{@ baseImageName }}" ]; then
  mv "$LATEST_KIWI_ISO" "base-images/{{@ baseImageName }}"
fi

if [ ! -f "base-images/{{@ baseImageName }}" ]; then
  log_err "Kiwi compilation failed to generate base-images/{{@ baseImageName }}!"
  exit 1
fi
log_sec "Kiwi successfully generated up-to-date base ISO: base-images/{{@ baseImageName }}"
