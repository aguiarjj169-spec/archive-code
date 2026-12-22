# Rust · egui

Em `src/motion.rs`, `blend` recebe um ID, um destino booleano e uma duração em segundos. O progresso usa o relógio de `ui.input`. A curva cúbica suave `u²(3-2u)` tem velocidade zero nas pontas. A inversão lê a posição atual e inicia o retorno desse ponto. Guarde só ajustes, sem interpoladores, no JSON do perfil.

Exemplo de `src/widgets.rs` dentro de `toggle`, após aplicar o clique.

```rust
let seconds = if motion { motion::SWITCH } else { 0. };
let t = motion::blend(ui, hit.id.with("knob"), *value, seconds);
let fill = rgb(0x374057).lerp_to_gamma(accent(), t);
```

Use um sufixo por propriedade. O ponteiro usa 0,12 s, o botão 0,16 s, a aba 0,20 s e o menu 0,22 s. Em `src/layouts.rs` a mesma área determina o clique e o fundo. Em `src/thox.rs` a opacidade da página é local ao grupo. Ao ocultar o menu, a área para de aceitar entrada.

Em `Layout::tabs`, leia os cliques nas seis áreas fixas antes de mover o indicador. `motion::position` usa um único ID e retorna um índice fracionário. `Layout::cursor` converte esse valor em um retângulo no eixo do trilho. Se a seleção sai da aba 2 e vai até a 5, o centro passa pelo índice 3,5 no meio da transição. Inverter nesse instante deve retomar o deslocamento em 3,5.

Para a seleção por linha, use a borda voltada para o conteúdo. Para preenchimento reto ou chanfrado, recorte o texto de contraste à área que o indicador atravessa. O ponteiro muda a cor dos ícones e rótulos. Teste com verde-limão e carmesim sobre fundo escuro.

Com `settings.motion` desligado, a duração da interface local é zero. A demonstração usa a preferência interna. A repintura periódica só ocorre na aba Exploit com o painel visível e varredura ou pulsação ativa. Os demais efeitos pedem outro quadro até alcançar o destino. Uma curva ausente no quadro anterior volta no estado do perfil.

Rode `cargo test --locked`. `motion::tests::reverse_then_stop` confere o meio da curva em 80 ms, a inversão sem salto, o cancelamento e o retorno após ausência. `motion::tests::one_selector_changes_direction` cobre a ida e a volta do indicador. `render_clicks_and_saved_profile` testa malhas e eventos do egui. Para avaliar texto e acabamento, abra a janela com `cargo run --locked`.
