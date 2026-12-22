#pragma once
#include "image.hpp"
#include <d3d11.h>

namespace thox {
// Exporta só o quadro da UI produzido pelo próprio renderizador.
inline bool writePng(const wchar_t* filename, UINT w, UINT h, UINT pitch, BYTE* data) {
    ComPtr<IWICImagingFactory> factory;
    ComPtr<IWICStream> file;
    ComPtr<IWICBitmapEncoder> encoder;
    ComPtr<IWICBitmapFrameEncode> frame;
    WICPixelFormatGUID format = GUID_WICPixelFormat32bppBGRA;
    if (FAILED(CoCreateInstance(CLSID_WICImagingFactory,nullptr,CLSCTX_INPROC_SERVER,IID_PPV_ARGS(&factory))) ||
        FAILED(factory->CreateStream(&file)) ||
        FAILED(file->InitializeFromFilename(filename,GENERIC_WRITE)) ||
        FAILED(factory->CreateEncoder(GUID_ContainerFormatPng,nullptr,&encoder)) ||
        FAILED(encoder->Initialize(file.Get(),WICBitmapEncoderNoCache)) ||
        FAILED(encoder->CreateNewFrame(&frame,nullptr)) ||
        FAILED(frame->Initialize(nullptr)) ||
        FAILED(frame->SetSize(w,h)) ||
        FAILED(frame->SetPixelFormat(&format)) || !IsEqualGUID(format,GUID_WICPixelFormat32bppBGRA)) return false;
    std::vector<BYTE> bgra(size_t(w)*h*4);
    for(UINT y=0;y<h;y++) for(UINT x=0;x<w;x++){
        const auto p=data+size_t(y)*pitch+4*x;
        auto q=bgra.data()+(size_t(y)*w+x)*4;
        q[0]=p[2]; q[1]=p[1]; q[2]=p[0]; q[3]=255;
    }
    return SUCCEEDED(frame->WritePixels(h,4*w,4*w*h,bgra.data())) &&
           SUCCEEDED(frame->Commit()) && SUCCEEDED(encoder->Commit());
}

inline bool captureUI(ID3D11Device* device, ID3D11DeviceContext* ctx, IDXGISwapChain* chain) {
    ComPtr<ID3D11Texture2D> back, cpu;
    if (FAILED(chain->GetBuffer(0,IID_PPV_ARGS(&back)))) return false;
    D3D11_TEXTURE2D_DESC desc{};
    back->GetDesc(&desc);
    if (desc.Format!=DXGI_FORMAT_R8G8B8A8_UNORM || desc.SampleDesc.Count!=1) return false;
    desc.Usage=D3D11_USAGE_STAGING;
    desc.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
    desc.MiscFlags=0;
    desc.BindFlags=0;
    if (FAILED(device->CreateTexture2D(&desc,nullptr,&cpu))) return false;
    ctx->CopyResource(cpu.Get(),back.Get());
    D3D11_MAPPED_SUBRESOURCE pixels{};
    if (FAILED(ctx->Map(cpu.Get(),0,D3D11_MAP_READ,0,&pixels))) return false;
    const auto path=localFile(L"Thox-Preview.png");
    bool ok=writePng(path.c_str(),desc.Width,desc.Height,pixels.RowPitch,static_cast<BYTE*>(pixels.pData));
    ctx->Unmap(cpu.Get(),0);
    return ok;
}
}
