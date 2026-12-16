#!/bin/sh
# Atajo: sh blender/b.sh script.py [args]
"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P "$1" -- "${@:2}" 2>&1 | grep -v "^Fra\|^$\|HIPEW\|Saved\|Blender"
