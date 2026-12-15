# [1/7] Enterprise Proxy Configuration
{{@if config.proxy.enabled}}
export HTTP_PROXY="{{@ proxyHttpUrl }}"
export HTTPS_PROXY="{{@ proxyHttpsUrl }}"
export NO_PROXY="{{@ config.proxy.noProxy }}"
export http_proxy="$HTTP_PROXY"
export https_proxy="$HTTPS_PROXY"
export no_proxy="$NO_PROXY"
log_sec "Enterprise proxy injected into execution environment."
{{@else}}
# Proxy is disabled in PEA configuration.
{{@/if}}
