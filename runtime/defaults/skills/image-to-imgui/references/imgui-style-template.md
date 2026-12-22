# ImGui Style Template (base)

```cpp
void ApplyTheme() {
    ImGuiStyle& s = ImGui::GetStyle();
    s.WindowRounding = 6.0f;
    s.ChildRounding = 6.0f;
    s.FrameRounding = 4.0f;
    s.PopupRounding = 4.0f;
    s.ScrollbarRounding = 6.0f;
    s.GrabRounding = 4.0f;
    s.TabRounding = 4.0f;
    s.WindowPadding = ImVec2(12, 12);
    s.FramePadding = ImVec2(8, 4);
    s.ItemSpacing = ImVec2(8, 8);
    s.ItemInnerSpacing = ImVec2(6, 6);
    s.WindowBorderSize = 1.0f;
    s.ChildBorderSize = 1.0f;
    s.FrameBorderSize = 0.0f;

    ImVec4* c = s.Colors;
    c[ImGuiCol_WindowBg] = ImVec4(0.08f, 0.08f, 0.10f, 1.00f);
    c[ImGuiCol_ChildBg]  = ImVec4(0.10f, 0.10f, 0.13f, 1.00f);
    c[ImGuiCol_Border]   = ImVec4(0.20f, 0.20f, 0.24f, 1.00f);
    c[ImGuiCol_Text]     = ImVec4(0.95f, 0.95f, 0.96f, 1.00f);
    c[ImGuiCol_TextDisabled] = ImVec4(0.55f, 0.55f, 0.60f, 1.00f);
    c[ImGuiCol_CheckMark]= ImVec4(0.45f, 0.80f, 1.00f, 1.00f);
    c[ImGuiCol_SliderGrab]=ImVec4(0.45f, 0.80f, 1.00f, 1.00f);
    c[ImGuiCol_Button]   = ImVec4(0.16f, 0.16f, 0.20f, 1.00f);
    c[ImGuiCol_ButtonHovered]=ImVec4(0.20f, 0.20f, 0.26f, 1.00f);
    c[ImGuiCol_ButtonActive]= ImVec4(0.24f, 0.24f, 0.30f, 1.00f);
    c[ImGuiCol_Header]   = ImVec4(0.18f, 0.18f, 0.22f, 1.00f);
    c[ImGuiCol_HeaderHovered]=ImVec4(0.22f, 0.22f, 0.28f, 1.00f);
    c[ImGuiCol_HeaderActive]= ImVec4(0.26f, 0.26f, 0.32f, 1.00f);
}
```

## Checklist de fidelidade
- [ ] Cores batem (fundo/painel/accent/texto/borda)
- [ ] Rounding/border/padding batem
- [ ] Layout (sidebar/tabs/colunas) bate
- [ ] Tipos de widget batem
- [ ] Labels/ordem batem
- [ ] Espaçamentos proporcionais batem
