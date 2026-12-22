cmake_minimum_required(VERSION 3.24)
project(Thox LANGUAGES CXX)
include(FetchContent)
include(CTest)

# Para compilar sem rede, aponte FETCHCONTENT_SOURCE_DIR_IMGUI para a versão 1.91.9b.
FetchContent_Declare(imgui
    URL https://codeload.github.com/ocornut/imgui/zip/refs/tags/v1.91.9b
    URL_HASH SHA256=fd37507c8476a6d14cc7c4b352401f31bcbd0f0d995d35390811e968c466f46e
    DOWNLOAD_EXTRACT_TIMESTAMP TRUE)
FetchContent_MakeAvailable(imgui)
add_library(thox_ui OBJECT
    ${imgui_SOURCE_DIR}/imgui.cpp
    ${imgui_SOURCE_DIR}/imgui_draw.cpp
    ${imgui_SOURCE_DIR}/imgui_widgets.cpp
    ${imgui_SOURCE_DIR}/imgui_tables.cpp
    thox.cpp)
target_include_directories(thox_ui PUBLIC ${imgui_SOURCE_DIR} ${imgui_SOURCE_DIR}/backends)
target_compile_features(thox_ui PUBLIC cxx_std_17)
if(MSVC)
    target_compile_options(thox_ui PUBLIC /utf-8)
endif()

if(WIN32)
    add_executable(Thox WIN32
        win32.cpp
        ${imgui_SOURCE_DIR}/backends/imgui_impl_win32.cpp
        ${imgui_SOURCE_DIR}/backends/imgui_impl_dx11.cpp)
    target_compile_definitions(Thox PRIVATE NOMINMAX UNICODE _UNICODE)
    target_link_libraries(Thox PRIVATE thox_ui d3d11 dxgi dwmapi imm32 user32 gdi32 ole32 windowscodecs uuid)
    if(MINGW)
        target_link_libraries(Thox PRIVATE d3dcompiler_47)
    else()
        target_link_libraries(Thox PRIVATE d3dcompiler)
    endif()
    add_custom_command(TARGET Thox POST_BUILD
        COMMAND ${CMAKE_COMMAND} -E copy_if_different
        "${CMAKE_CURRENT_SOURCE_DIR}/operator.png" "$<TARGET_FILE_DIR:Thox>/operator.png"
        COMMAND ${CMAKE_COMMAND} -E copy_if_different
        "${imgui_SOURCE_DIR}/LICENSE.txt" "$<TARGET_FILE_DIR:Thox>/LICENSE-ImGui.txt")
endif()

if(BUILD_TESTING)
    add_executable(ThoxTest test.cpp)
    target_link_libraries(ThoxTest PRIVATE thox_ui)
    add_test(NAME Interacoes COMMAND ThoxTest)
endif()
if(BUILD_TESTING AND TARGET Thox)
    add_test(NAME RenderDX11 COMMAND Thox --smoke)
    set_tests_properties(RenderDX11 PROPERTIES TIMEOUT 30)
endif()

