# [5/7] BASE ISO FETCH & RIGOROUS SHA-256 CHECKSUM VERIFICATION
mkdir -p base-images

EXPECTED_SHA256="{{@ config.baseIsoSha256 }}"
TARGET_ISO="base-images/{{@ baseImageName }}"

if [ ! -f "$TARGET_ISO" ]; then
  log_info "Base ISO $TARGET_ISO not found locally. Initiating secure download..."
  ISO_URL="{{@ config.baseIsoUrl }}"
{{@if isCommercial && config.scc.regCode}}
  # Commercial Mode: Authenticated download via SCC credentials
  log_sec "Fetching commercial SLE Micro ISO via SCC authentication token..."
  curl -fSL {{@ curlProxyFlag }}-H "Authorization: Bearer {{@ config.scc.regCode }}" \
    -o "$TARGET_ISO" "$ISO_URL" || {
      log_warn "Direct download with token failed. Falling back to direct URL or manual placement..."
      curl -fSL {{@ curlProxyFlag }}-o "$TARGET_ISO" "$ISO_URL"
    }
{{@else}}
  # Free Mode: Public openSUSE Mirror download
  curl -fSL {{@ curlProxyFlag }}-o "$TARGET_ISO" "$ISO_URL"
{{@/if}}
fi

log_info "Verifying SHA-256 checksum of $TARGET_ISO against embedded hash..."
CALCULATED_HASH=$(sha256sum "$TARGET_ISO" | awk '{print $1}')

if [ "$CALCULATED_HASH" != "$EXPECTED_SHA256" ]; then
  echo ""
  log_err "=========================================================================="
  log_err "CRITICAL SECURITY ERROR: SHA-256 CHECKSUM MISMATCH DETECTED!"
  log_err "Target File:     $TARGET_ISO"
  log_err "Expected Hash:   $EXPECTED_SHA256"
  log_err "Calculated Hash: $CALCULATED_HASH"
  log_err "Aborting build immediately to prevent supply-chain tampering."
  log_err "=========================================================================="
  exit 1
fi

log_sec "ISO SHA-256 Verification PASSED: $CALCULATED_HASH"
