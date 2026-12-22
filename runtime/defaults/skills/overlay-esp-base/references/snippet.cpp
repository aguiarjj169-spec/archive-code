// Snippet base (conceitual) - ESP box
struct Vec2 { float x,y; };
struct Vec3 { float x,y,z; };
bool WorldToScreen(const Vec3& w, Vec2& s); // implementar por jogo/engine

void DrawBox(Vec2 top, Vec2 bottom) {
  // usar ImGui::GetBackgroundDrawList()->AddRect(...)
  (void)top; (void)bottom;
}
