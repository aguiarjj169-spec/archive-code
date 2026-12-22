#pragma once
#include <wincodec.h>
#include <vector>
#include <wrl/client.h>
#include "thox.hpp"

namespace thox {
using Microsoft::WRL::ComPtr;
inline std::wstring localFile(const wchar_t* file) {
    wchar_t path[32768];
    DWORD n=GetModuleFileNameW(nullptr,path,32768);
    const std::wstring value(path,n);
    return value.substr(0,value.find_last_of(L"\\/")+1)+file;
}

// WIC converte o PNG uma vez para RGBA com alfa reto, como espera o backend do ImGui.
inline bool loadOperator(ID3D11Device* device,ComPtr<ID3D11ShaderResourceView>& view, Resources& res) {
    ComPtr<IWICImagingFactory> factory;
    ComPtr<IWICBitmapDecoder> decoder;
    ComPtr<IWICBitmapFrameDecode> frame;
    ComPtr<IWICFormatConverter> converter;
    if(FAILED(CoCreateInstance(CLSID_WICImagingFactory,nullptr,CLSCTX_INPROC_SERVER,IID_PPV_ARGS(&factory))) ||
       FAILED(factory->CreateDecoderFromFilename(localFile(L"operator.png").c_str(),nullptr,GENERIC_READ,WICDecodeMetadataCacheOnLoad,&decoder)) ||
       FAILED(decoder->GetFrame(0,&frame)) || FAILED(factory->CreateFormatConverter(&converter)) ||
       FAILED(converter->Initialize(frame.Get(),GUID_WICPixelFormat32bppRGBA,WICBitmapDitherTypeNone,nullptr,0,WICBitmapPaletteTypeCustom))) return false;
    UINT w,h;
    if (FAILED(converter->GetSize(&w,&h)) || !w || !h || w>8192 || h>8192) return false;
    std::vector<BYTE> pixels(w*h*4);
    if(FAILED(converter->CopyPixels(nullptr,w*4,UINT(pixels.size()),pixels.data())))return false;
    D3D11_TEXTURE2D_DESC d{};
    d.Width=w;d.Height=h;d.ArraySize=d.MipLevels=d.SampleDesc.Count=1;
    d.Format=DXGI_FORMAT_R8G8B8A8_UNORM;d.BindFlags=D3D11_BIND_SHADER_RESOURCE;
    D3D11_SUBRESOURCE_DATA data{pixels.data(),w*4,0};
    ComPtr<ID3D11Texture2D> tex;
    if(FAILED(device->CreateTexture2D(&d,&data,&tex)) ||
       FAILED(device->CreateShaderResourceView(tex.Get(),nullptr,&view)))return false;
    res.texture=(ImTextureID)(intptr_t)view.Get();
    res.ratio=float(w)/h;
    return true;
}
} // namespace thox
