@echo off
chcp 65001 >nul
title TS文件合并工具

echo.
echo =========================================
echo     TS文件合并工具（简单版）
echo =========================================
echo.

rem 统计文件数量
set count=0
for %%f in (*.ts) do set /a count+=1

if %count% equ 0 (
    echo 错误：没有找到.ts文件！
    echo 请确保批处理文件放在包含.ts文件的目录中
    pause
    exit /b 1
)

echo 找到 %count% 个TS文件
echo 文件列表：
echo ====================
for /f "tokens=*" %%f in ('dir /b *.ts ^| sort') do (
    echo %%f
)
echo ====================
echo.

rem 删除旧的合并文件
if exist "merge.ts" (
    echo 发现已存在的merge.ts，正在删除...
    del "merge.ts"
)

echo 正在按顺序合并文件...
echo.

rem 创建合并列表文件
dir /b *.ts | sort > filelist.txt

rem 读取列表文件并合并
setlocal enabledelayedexpansion
set first=1
for /f "usebackq delims=" %%f in ("filelist.txt") do (
    if !first! equ 1 (
        echo 复制第一个文件: %%f
        copy /b "%%f" merge.ts >nul
        set first=0
    ) else (
        echo 追加文件: %%f
        copy /b merge.ts + "%%f" merge.ts >nul
    )
)

rem 删除列表文件
del filelist.txt

echo.
echo =========================================
echo 合并完成！
echo.

rem 显示合并后的文件信息
if exist merge.ts (
    for %%F in (merge.ts) do (
        echo 文件名: merge.ts
        echo 文件大小: %%~zF 字节
    )
    echo.
    echo 验证: 合并成功!
) else (
    echo 错误: 合并失败!
)

echo =========================================
echo.
pause