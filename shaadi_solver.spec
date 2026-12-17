# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller --onedir specification for Shaadi Seating Solver."""

from pathlib import Path
from PyInstaller.utils.hooks import collect_all

ROOT_DIR = Path(SPECPATH)

datas = [
    (str(ROOT_DIR / "frontend" / "dist"), "frontend/dist"),
]
binaries = []
hiddenimports = [
    "shaadi_solver",
    "shaadi_solver.handler",
    "shaadi_solver.local_server",
    "shaadi_solver.models",
    "shaadi_solver.presets",
    "shaadi_solver.solver",
]

for pkg in ("webview", "clr_loader", "pythonnet"):
    pkg_datas, pkg_binaries, pkg_hidden = collect_all(pkg)
    datas += pkg_datas
    binaries += pkg_binaries
    hiddenimports += pkg_hidden

icon_file = ROOT_DIR / "assets" / "shaadi_solver.ico"
if icon_file.is_file():
    datas.append((str(ROOT_DIR / "assets"), "assets"))
    exe_icon = str(icon_file)
else:
    exe_icon = None

a = Analysis(
    [str(ROOT_DIR / "src" / "shaadi_solver" / "desktop_app.py")],
    pathex=[str(ROOT_DIR / "src")],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="ShaadiSeatingSolver",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=exe_icon,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name="ShaadiSeatingSolver",
)
