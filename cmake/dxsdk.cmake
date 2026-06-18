# Legacy DirectX SDK June 2010 discovery module for projects that already
# selected a compiler/toolchain, for example setup-wdk7's wdk7.cmake.

cmake_minimum_required(VERSION 3.20)

if(DEFINED DXSDK_ROOT AND NOT DXSDK_ROOT STREQUAL "")
    file(TO_CMAKE_PATH "${DXSDK_ROOT}" _DXSDK_ROOT)
elseif(DEFINED DIRECTX_SDK_ROOT AND NOT DIRECTX_SDK_ROOT STREQUAL "")
    file(TO_CMAKE_PATH "${DIRECTX_SDK_ROOT}" _DXSDK_ROOT)
elseif(DEFINED ENV{DXSDK_ROOT} AND NOT "$ENV{DXSDK_ROOT}" STREQUAL "")
    file(TO_CMAKE_PATH "$ENV{DXSDK_ROOT}" _DXSDK_ROOT)
elseif(DEFINED ENV{DXSDK_DIR} AND NOT "$ENV{DXSDK_DIR}" STREQUAL "")
    file(TO_CMAKE_PATH "$ENV{DXSDK_DIR}" _DXSDK_ROOT)
elseif(DEFINED ENV{DIRECTX_SDK_ROOT} AND NOT "$ENV{DIRECTX_SDK_ROOT}" STREQUAL "")
    file(TO_CMAKE_PATH "$ENV{DIRECTX_SDK_ROOT}" _DXSDK_ROOT)
else()
    set(_DXSDK_ROOT "")
endif()

string(REGEX REPLACE "/+$" "" _DXSDK_ROOT "${_DXSDK_ROOT}")

set(_DXSDK_CANDIDATES "")
if(NOT _DXSDK_ROOT STREQUAL "")
    list(APPEND _DXSDK_CANDIDATES "${_DXSDK_ROOT}")
endif()
list(APPEND _DXSDK_CANDIDATES
        "C:/Program Files (x86)/Microsoft DirectX SDK (June 2010)"
        "C:/Program Files/Microsoft DirectX SDK (June 2010)")

function(_dxsdk_dir_has_files out_var dir)
    set(_missing FALSE)
    foreach(_file IN LISTS ARGN)
        if(NOT EXISTS "${dir}/${_file}")
            set(_missing TRUE)
        endif()
    endforeach()

    if(_missing)
        set(${out_var} FALSE PARENT_SCOPE)
    else()
        set(${out_var} TRUE PARENT_SCOPE)
    endif()
endfunction()

set(DXSDK_FOUND FALSE)
foreach(_candidate IN LISTS _DXSDK_CANDIDATES)
    if(_candidate STREQUAL "")
        continue()
    endif()

    _dxsdk_dir_has_files(_DXSDK_HAS_INCLUDE "${_candidate}/Include"
            "d3dx9.h"
            "D3DX10.h"
            "D3DX11.h"
            "d3dcompiler.h"
            "xnamath.h")

    _dxsdk_dir_has_files(_DXSDK_HAS_X86_LIB "${_candidate}/Lib/x86"
            "d3dx9.lib"
            "d3dx10.lib"
            "d3dx11.lib"
            "d3dcompiler.lib"
            "dxguid.lib")

    _dxsdk_dir_has_files(_DXSDK_HAS_X64_LIB "${_candidate}/Lib/x64"
            "d3dx9.lib"
            "d3dx10.lib"
            "d3dx11.lib"
            "d3dcompiler.lib"
            "dxguid.lib")

    if(_DXSDK_HAS_INCLUDE AND _DXSDK_HAS_X86_LIB AND _DXSDK_HAS_X64_LIB)
        set(DXSDK_ROOT "${_candidate}" CACHE PATH "DirectX SDK June 2010 root" FORCE)
        set(DXSDK_INCLUDE_DIR "${_candidate}/Include" CACHE PATH "DirectX SDK Include directory" FORCE)
        set(DXSDK_LIB_X86 "${_candidate}/Lib/x86" CACHE PATH "DirectX SDK x86 library directory" FORCE)
        set(DXSDK_LIB_X64 "${_candidate}/Lib/x64" CACHE PATH "DirectX SDK x64 library directory" FORCE)
        set(DXSDK_UTILITIES_X86 "${_candidate}/Utilities/bin/x86" CACHE PATH "DirectX SDK x86 utilities directory" FORCE)
        set(DXSDK_UTILITIES_X64 "${_candidate}/Utilities/bin/x64" CACHE PATH "DirectX SDK x64 utilities directory" FORCE)
        set(DXSDK_FOUND TRUE)
        break()
    endif()
endforeach()

if(NOT DXSDK_FOUND)
    message(FATAL_ERROR "DirectX SDK June 2010 was not found. Set DXSDK_ROOT or run setup-dxsdk.")
endif()

if(DEFINED WDK7_ARCH)
    if(WDK7_ARCH STREQUAL "amd64" OR WDK7_ARCH STREQUAL "x64")
        set(_DXSDK_ACTIVE_LIB "${DXSDK_LIB_X64}")
        set(_DXSDK_ACTIVE_BIN "${DXSDK_UTILITIES_X64}")
    else()
        set(_DXSDK_ACTIVE_LIB "${DXSDK_LIB_X86}")
        set(_DXSDK_ACTIVE_BIN "${DXSDK_UTILITIES_X86}")
    endif()
elseif(CMAKE_SIZEOF_VOID_P EQUAL 8)
    set(_DXSDK_ACTIVE_LIB "${DXSDK_LIB_X64}")
    set(_DXSDK_ACTIVE_BIN "${DXSDK_UTILITIES_X64}")
else()
    set(_DXSDK_ACTIVE_LIB "${DXSDK_LIB_X86}")
    set(_DXSDK_ACTIVE_BIN "${DXSDK_UTILITIES_X86}")
endif()

if(NOT EXISTS "${_DXSDK_ACTIVE_LIB}")
    message(FATAL_ERROR "DirectX SDK June 2010 was found at '${DXSDK_ROOT}', but no library directory matches the active architecture.")
endif()

if(NOT EXISTS "${_DXSDK_ACTIVE_BIN}/fxc.exe")
    set(_DXSDK_ACTIVE_BIN "")
endif()

set(DXSDK_LIBRARY_DIR "${_DXSDK_ACTIVE_LIB}" CACHE PATH "DirectX SDK active architecture library directory" FORCE)
set(DXSDK_UTILITIES_DIR "${_DXSDK_ACTIVE_BIN}" CACHE PATH "DirectX SDK active architecture utilities directory" FORCE)

# Compatibility aliases for projects that prefer a less abbreviated name.
set(DIRECTX_SDK_ROOT "${DXSDK_ROOT}" CACHE PATH "DirectX SDK June 2010 root" FORCE)
set(DIRECTX_SDK_INCLUDE_DIR "${DXSDK_INCLUDE_DIR}" CACHE PATH "DirectX SDK Include directory" FORCE)
set(DIRECTX_SDK_LIBRARY_DIR "${DXSDK_LIBRARY_DIR}" CACHE PATH "DirectX SDK active architecture library directory" FORCE)
set(DIRECTX_SDK_LIB_X86 "${DXSDK_LIB_X86}" CACHE PATH "DirectX SDK x86 library directory" FORCE)
set(DIRECTX_SDK_LIB_X64 "${DXSDK_LIB_X64}" CACHE PATH "DirectX SDK x64 library directory" FORCE)
set(DIRECTX_SDK_UTILITIES_DIR "${DXSDK_UTILITIES_DIR}" CACHE PATH "DirectX SDK active architecture utilities directory" FORCE)
set(DIRECTX_SDK_UTILITIES_X86 "${DXSDK_UTILITIES_X86}" CACHE PATH "DirectX SDK x86 utilities directory" FORCE)
set(DIRECTX_SDK_UTILITIES_X64 "${DXSDK_UTILITIES_X64}" CACHE PATH "DirectX SDK x64 utilities directory" FORCE)

message(STATUS "[DXSDK] ROOT='${DXSDK_ROOT}' INCLUDE='${DXSDK_INCLUDE_DIR}' LIB='${DXSDK_LIBRARY_DIR}'")
