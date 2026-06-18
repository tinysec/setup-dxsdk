# setup-dxsdk

`setup-dxsdk` prepares the legacy DirectX SDK June 2010 in CI. It finds an
existing DXSDK install when available, restores a cached copy when possible, or
downloads and installs Microsoft's `DXSDK_Jun10.exe`.

This is not a DirectX 9-only SDK. DirectX SDK June 2010 includes D3DX9, D3DX10,
D3DX11, XNAMath, FXC, D3DCompiler_43, PIX-era tools, samples, documentation, and
older DirectX headers/import libraries. The action is named `setup-dxsdk` because
the download is the whole legacy SDK, even if the immediate use case is D3DX9.

## Scope

- Detects DXSDK from `root`, `DXSDK_ROOT`, `DXSDK_DIR`, `DIRECTX_SDK_ROOT`, or
  the default Microsoft install path.
- Downloads `DXSDK_Jun10.exe` from Microsoft's DirectX SDK download page when no
  usable install is found.
- SHA-512 validates the installer against known June 2010 SDK hashes unless a
  custom `sha512` input is supplied.
- Exposes `DXSDK_DIR`, `DXSDK_ROOT`, include/library/tool directories, and
  compatibility `DIRECTX_SDK_*` aliases.
- Provides `cmake/dxsdk.cmake` as a small variable module.

This action does not inject DXSDK include/lib directories into every target and
does not enable Direct3D or D3DX by default. Downstream projects should opt in
per target and choose libraries explicitly.

`setup-dxsdk` is not a compiler toolchain provider. Use `setup-wdk7` or another
toolchain action for `cl.exe` and `link.exe`.

## Usage

```yaml
jobs:
  build:
    runs-on: windows-2025
    steps:
      - uses: actions/checkout@v4

      - name: setup wdk7
        id: wdk7
        uses: tinysec/setup-wdk7@v1

      - name: setup dxsdk
        id: dxsdk
        uses: tinysec/setup-dxsdk@v1
        with:
          arch: x64

      - name: configure
        shell: cmd
        run: |
          cmake -S . -B build -G "${{ steps.wdk7.outputs.cmake-generator }}" ^
            -DCMAKE_TOOLCHAIN_FILE="${{ steps.wdk7.outputs.toolchain-file }}" ^
            -DWDK7_ARCH=amd64 ^
            -DDXSDK_ROOT="${{ steps.dxsdk.outputs.root }}"
```

Example CMake use:

```cmake
include("$ENV{DXSDK_CMAKE_FILE}")
target_include_directories(my_app PRIVATE "${DXSDK_INCLUDE_DIR}")
target_link_directories(my_app PRIVATE "${DXSDK_LIBRARY_DIR}")
target_link_libraries(my_app PRIVATE d3dx9 d3d9)
```

## Inputs

- `root`: explicit DirectX SDK June 2010 root.
- `arch`: active library/tool architecture, `x64` or `x86`. Defaults to `x64`.
- `download-url`: optional `DXSDK_Jun10.exe` URL list. The built-in Microsoft URL
  is tried after custom URLs.
- `sha512`: optional expected installer SHA-512. When empty, known Microsoft
  June 2010 SDK hashes are accepted.
- `repair-s1023`: default `true`. Retries after removing conflicting Visual C++
  2010 SP1 redistributables if the known DXSDK installer failure path is hit.

## Outputs

- `root`
- `include-dir`
- `library-dir`
- `lib-x86`
- `lib-x64`
- `utilities-dir`
- `utilities-x86`
- `utilities-x64`
- `cmake-module-dir`
- `dxsdk-cmake-file`

## Relationship To WDK7 And SDK7

Use the three setup actions for different layers:

```text
setup-wdk7   = compiler/linker/CRT/default WDK7 build environment
setup-sdk7   = Windows SDK 7.1 Include/Lib paths for APIs such as Direct2D
setup-dxsdk  = legacy DirectX SDK June 2010 Include/Lib/Tools for D3DX/FXC/XNAMath
```

Core Direct3D 9 (`d3d9.h` and `d3d9.lib`) is already available from WDK7. Use
`setup-dxsdk` when a project needs DXSDK-only pieces such as `d3dx9.h`,
`d3dx9.lib`, `d3dcompiler.lib`, `xnamath.h`, or `fxc.exe`.
