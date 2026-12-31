set -eu
export VK_ICD_FILENAMES=$PWD/sw/vk_swiftshader_icd.json
export LD_LIBRARY_PATH=$PWD/sw
node test.mjs

node fade.mjs
