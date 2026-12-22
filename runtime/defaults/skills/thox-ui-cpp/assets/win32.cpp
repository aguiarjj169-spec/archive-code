#include "thox.hpp"
#include "imgui_impl_dx11.h"
#include "imgui_impl_win32.h"
#include <windows.h>
#include <d3d11.h>
#include <wrl/client.h>
#include <cmath>
#include <string>
#include <algorithm>
#include "image.hpp"
#include "capture.hpp"
static bool exportUI=false;
#include "profiles.hpp"

extern IMGUI_IMPL_API LRESULT ImGui_ImplWin32_WndProcHandler(HWND,UINT,WPARAM,LPARAM);

namespace {
using Microsoft::WRL::ComPtr;
bool reduceMotion=false;

struct Renderer {
    ComPtr<IDXGISwapChain> chain;
    ComPtr<ID3D11Device> device;
    ComPtr<ID3D11DeviceContext> context;
    ComPtr<ID3D11RenderTargetView> target;
    UINT width=0, height=0;

    bool create(HWND window) {
        DXGI_SWAP_CHAIN_DESC description{};
        description.BufferCount = 2;
        description.BufferDesc.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
        description.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
        description.SampleDesc.Count = 1;
        description.OutputWindow = window;
        description.Windowed = TRUE;
        for (auto driver : {D3D_DRIVER_TYPE_HARDWARE,D3D_DRIVER_TYPE_WARP}) {
            if (SUCCEEDED(D3D11CreateDeviceAndSwapChain(nullptr,driver,nullptr,0,nullptr,0,
                    D3D11_SDK_VERSION,&description,&chain,&device,nullptr,&context))) return true;
        }
        return false;
    }

    bool resize(UINT w, UINT h) {
        if (w == width && h == height && target) return true;
        context->OMSetRenderTargets(0,nullptr,nullptr);
        target.Reset();
        if (FAILED(chain->ResizeBuffers(0,w,h,DXGI_FORMAT_UNKNOWN,0))) return false;
        ComPtr<ID3D11Texture2D> buffer;
        if (FAILED(chain->GetBuffer(0,IID_PPV_ARGS(&buffer)))) return false;
        if (FAILED(device->CreateRenderTargetView(buffer.Get(),nullptr,&target))) return false;
        width = w;
        height = h;
        return true;
    }

    bool present() {
        constexpr float clear[] = {0.016f,0.020f,0.035f,1.f};
        context->OMSetRenderTargets(1,target.GetAddressOf(),nullptr);
        context->ClearRenderTargetView(target.Get(),clear);
        ImGui_ImplDX11_RenderDrawData(ImGui::GetDrawData());
        if(exportUI) return thox::captureUI(device.Get(),context.Get(),chain.Get());
        HRESULT hr = chain->Present(1,0);
        if (hr == DXGI_STATUS_OCCLUDED) Sleep(40);
        return SUCCEEDED(hr);
    }
};

LRESULT CALLBACK onMessage(HWND window,UINT msg,WPARAM w,LPARAM l) {
    if(msg==WM_CREATE||msg==WM_SETTINGCHANGE){
        BOOL enabled=TRUE;
        if(SystemParametersInfoW(SPI_GETCLIENTAREAANIMATION,0,&enabled,0))
            reduceMotion=!enabled;
    }
    if (ImGui_ImplWin32_WndProcHandler(window,msg,w,l)) return 1;
    if (msg == WM_DPICHANGED) {
        auto rect = reinterpret_cast<RECT*>(l);
        SetWindowPos(window,nullptr,rect->left,rect->top,rect->right-rect->left,
                     rect->bottom-rect->top,SWP_NOACTIVATE | SWP_NOZORDER);
        return 0;
    }
    if (msg == WM_CLOSE) {
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(window,msg,w,l);
}

ImFont* loadFont(const char* name,float size) {
    char dir[MAX_PATH]{};
    const auto count = GetWindowsDirectoryA(dir,MAX_PATH);
    auto fonts = ImGui::GetIO().Fonts;
    if (count > 0 && count < MAX_PATH) {
        std::string path = std::string(dir) + "\\Fonts\\" + name;
        if (GetFileAttributesA(path.c_str()) != INVALID_FILE_ATTRIBUTES)
            return fonts->AddFontFromFileTTF(path.c_str(),size);
    }
    ImFontConfig config;
    config.SizePixels = size;
    return fonts->AddFontDefault(&config);
}

bool eventLoop(HWND window, Renderer& renderer, bool once) {
    thox::State state;
    const auto path=thox::localFile(L"thox.profiles");
    if(!once)thox::loadProfiles(path,state);
    float scale = 0;
    thox::Resources resources;
    ComPtr<ID3D11ShaderResourceView> texture;
    if(!thox::loadOperator(renderer.device.Get(),texture,resources))return false;
    while (true) {
        MSG msg{};
        while (PeekMessageW(&msg,nullptr,0,0,PM_REMOVE)) {
            if (msg.message == WM_QUIT) {
                if(!once && !thox::saveProfiles(path,state))
                    MessageBoxW(window,L"Não foi possível gravar thox.profiles ao lado do aplicativo.",L"Thox",MB_ICONWARNING);
                return true;
            }
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
        RECT client{};
        if (!GetClientRect(window,&client)) return false;
        if (IsIconic(window) || !client.right || !client.bottom) {
            if (once) return false;
            WaitMessage();
            continue;
        }
        if (!renderer.resize(client.right,client.bottom)) return false;
        const float dpi = std::max(.65f,std::min({ImGui_ImplWin32_GetDpiScaleForHwnd(window),client.right/1184.f,client.bottom/(thox::canvasHeight+4.f)}));
        if (dpi != scale) {
            ImGui_ImplDX11_InvalidateDeviceObjects();
            ImGui::GetIO().Fonts->Clear();
            loadFont("segoeui.ttf",std::round(18*dpi));
            resources.title=loadFont("seguisb.ttf",std::round(20*dpi));
            resources.brand=loadFont("segoeuib.ttf",std::round(29*dpi));
            resources.fine=loadFont("consola.ttf",std::round(15*dpi));
            ImGui::GetStyle() = ImGuiStyle{};
            ImGui::GetStyle().ScaleAllSizes(dpi);
            if (!ImGui_ImplDX11_CreateDeviceObjects()) return false;
            scale = dpi;
        }
        ImGui_ImplDX11_NewFrame();
        ImGui_ImplWin32_NewFrame();
        ImGui::NewFrame();
        resources.reduceMotion=reduceMotion||exportUI;
        thox::draw(state,scale,resources);
        ImGui::Render();
        if (!renderer.present()) return false;
        if (once) return ImGui::GetDrawData()->TotalVtxCount > 0;
    }
}

bool run(HWND window, bool once) {
    Renderer renderer;
    if (!renderer.create(window)) return false;
    IMGUI_CHECKVERSION();
    ImGui::CreateContext();
    ImGui::GetIO().ConfigFlags |= ImGuiConfigFlags_NavEnableKeyboard;
    ImGui::GetIO().IniFilename = nullptr;
    bool success = false;
    if (ImGui_ImplWin32_Init(window)) {
        if (ImGui_ImplDX11_Init(renderer.device.Get(),renderer.context.Get())) {
            if (!once) ShowWindow(window,SW_SHOW);
            success = eventLoop(window,renderer,once);
            ImGui_ImplDX11_Shutdown();
        }
        ImGui_ImplWin32_Shutdown();
    }
    ImGui::DestroyContext();
    return success;
}
} // namespace

int WINAPI WinMain(HINSTANCE instance,HINSTANCE,LPSTR args,int) {
    exportUI = std::string(args) == "--capture";
    const bool once = exportUI || std::string(args) == "--smoke";
    ImGui_ImplWin32_EnableDpiAwareness();
    WNDCLASSW wc{};
    wc.hInstance = instance;
    wc.lpfnWndProc = onMessage;
    wc.hCursor = LoadCursorW(nullptr,IDC_ARROW);
    wc.lpszClassName = L"ThoxPreview";
    if (!RegisterClassW(&wc)) return 1;
    const std::string label=preset::brand;
    const std::wstring caption(label.begin(),label.end());
    HWND window = CreateWindowW(wc.lpszClassName,caption.c_str(),WS_OVERLAPPEDWINDOW,
                                CW_USEDEFAULT,CW_USEDEFAULT,800,540,nullptr,nullptr,instance,nullptr);
    if (!window) return 1;
    const float dpi = ImGui_ImplWin32_GetDpiScaleForHwnd(window);
    SetWindowPos(window,nullptr,0,0,int(1280*dpi),int((thox::horizontal?860:800)*dpi),SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE);
    HRESULT com=CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED);
    const bool ok = SUCCEEDED(com) && run(window,once);
    if(SUCCEEDED(com))CoUninitialize();
    DestroyWindow(window);
    UnregisterClassW(wc.lpszClassName,instance);
    if (!ok && !once) MessageBoxW(nullptr,L"Confira operator.png ao lado do executável e o suporte a Direct3D 11.",L"Thox",MB_ICONERROR);
    return ok ? 0 : 1;
}



