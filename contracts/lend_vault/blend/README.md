# Blend v2 contracts used by the lend vault

The vault calls a Blend v2 lending pool. `pool.wasm` gives the vault its client and types. The other files run only in tests, so the vault is tested against Blend's own code.

Each file was fetched from Stellar Testnet with `stellar contract fetch` on 25 December 2026. Each hash matches the one Blend publishes in `blend-capital/blend-utils` `testnet.contracts.json` at commit `b05242d`.

| File                | Testnet contract                                           | SHA-256                                                            |
| ------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------ |
| `pool.wasm`         | `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF` | `a41fc53d6753b6c04eb15b021c55052366a4c8e0e21bc72700f461264ec1350e` |
| `backstop.wasm`     | `CBDVWXT433PRVTUNM56C3JREF3HIZHRBA64NB2C3B2UNCKIS65ZYCLZA` | `c1f4502a757e25c611f5a159bc1ab0eef64085adac6c68123dca66e87faffbc2` |
| `pool_factory.wasm` | `CDV6RX4CGPCOKGTBFS52V3LMWQGZN3LCQTXF5RVPOOCG4XVMHXQ4NTF6` | `31328050548831f63d2b72e37bcfd0bb7371b7907135755dbe09ed434d755ca9` |
| `emitter.wasm`      | `CC3WJVJINN4E3LPMNTWKK7LQZLYDQMZHZA7EZGXATPHHBPKNZRIO3KZ6` | `438a5528cff17ede6fe515f095c43c5f15727af17d006971485e52462e7e7b89` |
| `comet.wasm`        | `CA5UTUUPHYL5K22UBRUVC37EARZUGYOSGK3IKIXG2JLCC5ZZLI4BDWDM` | `8abc28913035c07411ed5d134e6bfeab4723d97ddd4d1a22a0605d35c94d1a36` |
| `oracle_mock.wasm`  | `CAZOKR2Y5E2OSWSIBRVZMJ47RUTQPIGVWSAQ2UISGAVC46XKPGDG5PKI` | `66c0b87b5eb481be594175d59e66ec9a9ac8945be0fec4e09f6c28bf7a1708be` |

To check them again:

```sh
shasum -a 256 contracts/lend_vault/blend/*.wasm
```
