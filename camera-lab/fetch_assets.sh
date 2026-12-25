#!/bin/bash
# Openly licensed 3D parts, downloaded at run time (never committed): MakeHuman / MPFB2 shapes and skins (assets CC0), Poly Haven rooms (CC0).
set -e; cd "$(dirname "$0")"; mkdir -p cache/hdri; cd cache
[ -d mpfb2 ] || GIT_LFS_SKIP_SMUDGE=1 git clone -q --depth 1 https://github.com/makehumancommunity/mpfb2 mpfb2
[ -d mh/usr ] || { curl -fsSLO https://archive.ubuntu.com/ubuntu/pool/universe/m/makehuman/makehuman-data_1.1.1-1_all.deb; dpkg-deb -x makehuman-data_1.1.1-1_all.deb mh; rm -f makehuman-data*.deb; }
for h in lythwood_room hotel_room; do [ -s hdri/${h}_4k.hdr ] || curl -fsSL -o hdri/${h}_4k.hdr https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/${h}_4k.hdr; done
