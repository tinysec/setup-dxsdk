# setup-dxsdk

[![CI](https://github.com/tinysec/setup-dxsdk/actions/workflows/ci.yaml/badge.svg)](https://github.com/tinysec/setup-dxsdk/actions/workflows/ci.yaml)
[![Release](https://img.shields.io/github/v/release/tinysec/setup-dxsdk?display_name=tag&sort=semver)](https://github.com/tinysec/setup-dxsdk/releases)
[![GitHub Action](https://img.shields.io/badge/GitHub%20Action-setup--dxsdk-2088ff?logo=githubactions)](https://github.com/tinysec/setup-dxsdk)

`setup-dxsdk` prepares the legacy DirectX SDK June 2010 in CI. It finds an
existing DXSDK install when available, restores a cached copy when possible, or
downloads and installs Microsoft's `DXSDK_Jun10.exe`.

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

      - name: build with cmake
        shell: cmd
        run: |
          cmake -S . -B build -G "${{ steps.wdk7.outputs.cmake-generator }}" ^
            -DCMAKE_TOOLCHAIN_FILE="${{ steps.wdk7.outputs.toolchain-file }}" ^
            -DWDK7_ARCH=amd64 ^
            -DDXSDK_ROOT="${{ steps.dxsdk.outputs.root }}"
          cmake --build build
```

## CMake

```cmake
include("$ENV{DXSDK_CMAKE_FILE}")

target_include_directories(my_app PRIVATE "${DXSDK_INCLUDE_DIR}")
target_link_directories(my_app PRIVATE "${DXSDK_LIBRARY_DIR}")
target_link_libraries(my_app PRIVATE d3dx9 d3d9)
```

## Releases

Use the floating action tag:

```yaml
uses: tinysec/setup-dxsdk@v1
```

The `v1` and `v1.0.0` tags/releases are rolling aliases for the latest v1
release.
