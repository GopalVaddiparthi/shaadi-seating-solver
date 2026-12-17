; Inno Setup 6 script for Shaadi Seating Solver

#define MyAppName "Shaadi Seating Solver"
#define MyAppVersion "1.0.0"
#define MyAppExeName "ShaadiSeatingSolver.exe"

[Setup]
AppId={{8E3D9A14-5B7C-4F2A-9D1E-6C4B2A8F1033}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
OutputDir=..\release
OutputBaseFilename=ShaadiSeatingSolver_Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
#if FileExists("..\assets\shaadi_solver.ico")
SetupIconFile=..\assets\shaadi_solver.ico
#endif

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "..\dist\ShaadiSeatingSolver\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
