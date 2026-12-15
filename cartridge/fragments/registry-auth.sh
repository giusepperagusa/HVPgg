# [4/7] Registry Authentication & Subscription Validation
{{@if isCommercial && config.scc.regCode}}
log_sec "Commercial Mode: Authenticating Podman against registry.suse.com..."
if [ -n "${SUSE_REGISTRY_USER:-}" ] && [ -n "${SUSE_REGISTRY_PASSWORD:-}" ]; then
  echo "$SUSE_REGISTRY_PASSWORD" | sudo podman login registry.suse.com --username "$SUSE_REGISTRY_USER" --password-stdin
else
  log_info "Using SCC Registration Token for SUSE Registry authentication..."
  echo "{{@ config.scc.regCode }}" | sudo podman login registry.suse.com --username "{{@ sccLoginEmail }}" --password-stdin || {
    log_warn "Podman login against registry.suse.com failed. Ensure valid SCC account credentials if using protected containers."
  }
fi
{{@else}}
log_info "Free Mode (openSUSE Leap Immutable): Using public openSUSE OCI container registries."
{{@/if}}
