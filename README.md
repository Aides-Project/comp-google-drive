# Google Drive for Aides

This component requires Aides 0.8.1, host service v1 and file v1. The interactive file browser and the private Agent use separate connections. Aides must approve and configure each integration before sign-in is available. The package supplies no credentials.

## Development

Use Node 24.12 or later and a reviewed checkout of Aides components with the Drive contracts. Set AIDES_COMPONENT_CLI to its absolute cli/index.mts path. Test with synthetic data in a disposable workspace.

~~~sh
for cmd in inspect validate locales test; do node "$AIDES_COMPONENT_CLI" "$cmd" || exit 1; done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node --test 'test/**/*.test.{js,mjs,cjs,ts,mts,cts}'
node "$AIDES_COMPONENT_CLI" package
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~
