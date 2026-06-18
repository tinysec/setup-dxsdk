cmake_minimum_required(VERSION 3.20)

project(setup_dxsdk_e2e LANGUAGES CXX)

if(DEFINED ENV{DXSDK_CMAKE_FILE} AND NOT "$ENV{DXSDK_CMAKE_FILE}" STREQUAL "")
    include("$ENV{DXSDK_CMAKE_FILE}")
else()
    include("${CMAKE_CURRENT_LIST_DIR}/../../../cmake/dxsdk.cmake")
endif()

add_executable(e2e_d3dx9 d3dx9.cpp)
target_include_directories(e2e_d3dx9 PRIVATE "${DXSDK_INCLUDE_DIR}")
target_link_directories(e2e_d3dx9 PRIVATE "${DXSDK_LIBRARY_DIR}")
target_link_libraries(e2e_d3dx9 PRIVATE d3dx9 d3d9)
