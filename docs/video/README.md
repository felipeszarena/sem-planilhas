# Vídeo de demonstração

`sem-planilhas-demo.mp4` (e o `.gif` do README) é gerado a partir de `demo.html`, uma página que desenha cada quadro a partir do tempo (`demo.html?t=12.5`). Para regenerar depois de mudar o texto:

```bash
mkdir -p /tmp/frames
for n in $(seq 0 431); do
  t=$(echo "scale=4; $n/12" | bc)
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --hide-scrollbars \
    --window-size=1280,720 --screenshot=/tmp/frames/$(printf %04d $n).png "file://$PWD/demo.html?t=$t"
done
ffmpeg -y -framerate 12 -i /tmp/frames/%04d.png -c:v libx264 -pix_fmt yuv420p -r 24 sem-planilhas-demo.mp4
ffmpeg -y -i sem-planilhas-demo.mp4 -vf "fps=10,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse" sem-planilhas-demo.gif
```

Todos os nomes de empresas, pessoas, fundos e portais são fictícios.
