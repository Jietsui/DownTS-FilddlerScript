import System;
import System.IO;
import System.Text;
import System.Security.Cryptography;
import Fiddler;

class Handlers
{
    // 设置保存路径 - 可自定义修改
    static var savePath: String = "C:\\FiddlerCaptured\\TSFiles\\";
    static var bAutoSaveTS: boolean = true;
    static var urlToFolderMap: System.Collections.Hashtable = new System.Collections.Hashtable();
    
    // 在Fiddler启动时运行
    static function OnBoot()
    {
        // 确保保存目录存在
        if (!Directory.Exists(savePath)) {
            Directory.CreateDirectory(savePath);
        }
        
        // 在状态栏显示信息
        FiddlerObject.StatusText = "TS文件保存脚本已加载 (保存到: " + savePath + ")";
        
        FiddlerApplication.Log.LogString("TS文件保存脚本已初始化");
    }
    
    // 在每个响应之前调用
    static function OnBeforeResponse(oSession: Session)
    {
        // 检查并保存TS文件
        CheckAndSaveTSFile(oSession);
    }
    
    // 检查并保存TS文件的函数
    static function CheckAndSaveTSFile(oSession: Session)
    {
        if (!bAutoSaveTS) return;
        
        // 检查URL是否包含.ts
        var url: String = oSession.url.ToLower();
        var isTSFile: boolean = false;
        
        if (url.Contains(".ts")) {
            isTSFile = true;
        }
        
        // 检查Content-Type
        if (!isTSFile && oSession.oResponse.headers.Exists("Content-Type")) {
            var contentType: String = oSession.oResponse.headers["Content-Type"].ToLower();
            if (contentType.Contains("video/mp2t") || 
            contentType.Contains("application/octet-stream")) {
                isTSFile = true;
            }
        }
        
        if (isTSFile && oSession.responseBodyBytes != null && oSession.responseBodyBytes.Length > 100) {
            SaveTSFile(oSession);
        }
    }
    
    // 保存TS文件
    static function SaveTSFile(oSession: Session)
    {
        try {
            // 获取来源网址（Referer）
            var referer: String = "";
            if (oSession.oRequest.headers.Exists("Referer")) {
                referer = oSession.oRequest.headers["Referer"];
            }
            
            // 如果来源网址为空，使用当前会话的hostname
            if (String.IsNullOrEmpty(referer)) {
                referer = oSession.hostname;
            }
            
            // 为来源网址生成一个基于MD5的文件夹名
            var folderName: String = GetFolderNameForUrl(referer);
            var folderPath: String = Path.Combine(savePath, folderName);
            
            // 确保文件夹存在
            if (!Directory.Exists(folderPath)) {
                Directory.CreateDirectory(folderPath);
            }
            
            // 从URL提取文件名
            var originalFileName: String = GetFileNameFromUrl(oSession.url);
            var formattedFileName: String = FormatFileName(originalFileName);
            var fullPath: String = Path.Combine(folderPath, formattedFileName);
            
            // 检查文件是否已存在且非空
            var shouldSkip: boolean = false;
            if (File.Exists(fullPath)) {
                var fileInfo: FileInfo = new FileInfo(fullPath);
                // 如果文件大小大于0，跳过保存（避免覆盖非空文件）
                if (fileInfo.Length > 2000) {
                    FiddlerObject.log("跳过 " + folderName + "/" + formattedFileName + " (文件已存在且非空)");
                    shouldSkip = true;
                } else {
                    // 文件大小为0，覆盖它
                    FiddlerObject.log("覆盖 " + folderName + "/" + formattedFileName + " (文件大小为0)");
                }
            }
            
            if (!shouldSkip) {
                // 保存文件
                File.WriteAllBytes(fullPath, oSession.responseBodyBytes);
                
                // 在日志中显示
                FiddlerObject.log("TS文件已保存: " + folderName + "/" + formattedFileName + 
                    (originalFileName != formattedFileName ? " (原文件名: " + originalFileName + ")" : ""));
                
                // 标记会话
                oSession["ui-color"] = "green";
            }
            
        } catch (e) {
            FiddlerObject.log("保存TS文件失败: " + e.Message);
        }
    }
    
    // 为网址生成基于MD5的文件夹名
    static function GetFolderNameForUrl(url: String): String
    {
        try {
            // 如果已经为这个网址生成过文件夹名，直接返回
            if (urlToFolderMap.ContainsKey(url)) {
                return urlToFolderMap[url];
            }
            
            // 使用MD5哈希生成文件夹名
            var md5Hash: String = GetMD5Hash(url);
            var folderName: String = "vid_" + md5Hash;
            
            // 保存到映射表
            urlToFolderMap[url] = folderName;
            
            // 创建文件夹和标记文件
            var folderPath: String = Path.Combine(savePath, folderName);
            if (!Directory.Exists(folderPath)) {
                Directory.CreateDirectory(folderPath);
            }
            
            // 创建标记文件记录原始URL
            File.WriteAllText(Path.Combine(folderPath, "source_url.txt"), url);
            
            return folderName;
            
        } catch (e) {
            // 如果出错，返回基于时间戳的文件夹名
            FiddlerObject.log("生成文件夹名失败: " + e.Message);
            return "vid_" + DateTime.Now.ToString("yyyyMMdd_HHmmss_fff");
        }
    }
    
    // 计算字符串的MD5哈希值
    static function GetMD5Hash(input: String): String
    {
        try {
            // 创建MD5实例
            var md5: MD5 = MD5.Create();
            
            // 将字符串转换为字节数组
            var inputBytes: byte[] = Encoding.UTF8.GetBytes(input);
            
            // 计算哈希值
            var hashBytes: byte[] = md5.ComputeHash(inputBytes);
            
            // 将字节数组转换为十六进制字符串
            var sb: StringBuilder = new StringBuilder();
            for (var i: int = 0; i < hashBytes.Length; i++) {
                sb.Append(hashBytes[i].ToString("x2")); // x2表示以小写十六进制格式输出，2位
            }
            
            return sb.ToString();
            
        } catch (e) {
            // 如果MD5不可用，使用简单的哈希函数作为后备
            return GetSimpleHash(input);
        }
    }
    
    // 简单的哈希函数作为后备
    static function GetSimpleHash(input: String): String
    {
        try {
            var hash: int = 0;
            
            for (var i: int = 0; i < input.Length; i++) {
                // 使用简单的哈希算法
                var ch: int = input[i];
                hash = ((hash * 31) + ch);
                
                // 限制为32位整数（使用位与操作）
                // 这里使用0x7FFFFFFF来确保正数
                hash = hash & 0x7FFFFFFF;
            }
            
            // 转换为十六进制
            var hexHash: String = hash.ToString("x");
            
            // 确保长度为8个字符
            while (hexHash.Length < 8) {
                hexHash = "0" + hexHash;
            }
            
            return hexHash;
            
        } catch (e) {
            // 如果出错，返回基于时间的哈希
            return DateTime.Now.Ticks.ToString("x").Substring(0, 8);
        }
    }
    
    // 从URL提取文件名
    static function GetFileNameFromUrl(url: String): String
    {
        try {
            // 获取文件名部分
            var parts: String[] = url.Split("/");
            if (parts.Length > 0) {
                var fileName: String = parts[parts.Length - 1];
                
                // 移除查询参数
                var queryIndex: int = fileName.IndexOf("?");
                if (queryIndex > 0) {
                    fileName = fileName.Substring(0, queryIndex);
                }
                
                // 确保有.ts扩展名
                if (!fileName.ToLower().EndsWith(".ts")) {
                    fileName = fileName + ".ts";
                }
                
                // 简单清理
                fileName = fileName.Replace(":", "_")
                    .Replace("*", "_")
                    .Replace("?", "_")
                    .Replace("\"", "_")
                    .Replace("<", "_")
                    .Replace(">", "_")
                    .Replace("|", "_");
                
                return fileName;
            }
        } catch (e) {
            // 如果出错，返回默认文件名
        }
        
        return "ts_file_" + DateTime.Now.ToString("yyyyMMdd_HHmmss") + ".ts";
    }
    
    // 格式化文件名：如果文件名是纯数字且不足4位，就在前面补0
    static function FormatFileName(fileName: String): String
    {
        try {
            // 获取文件名和扩展名
            var nameWithoutExt: String = Path.GetFileNameWithoutExtension(fileName);
            var extension: String = Path.GetExtension(fileName);
            
            // 检查文件名是否只包含数字
            var isNumeric: boolean = true;
            for (var i: int = 0; i < nameWithoutExt.Length; i++) {
                var ch: Char = nameWithoutExt[i];
                if (ch < '0' || ch > '9') {
                    isNumeric = false;
                    break;
                }
            }
            
            // 如果文件名是纯数字且长度小于4，在前面补0
            if (isNumeric && nameWithoutExt.Length < 4) {
                var num: int = parseInt(nameWithoutExt);
                var formattedName: String;
                
                if (num < 10) {
                    formattedName = "000" + num;
                } else if (num < 100) {
                    formattedName = "00" + num;
                } else if (num < 1000) {
                    formattedName = "0" + num;
                } else {
                    formattedName = num.ToString();
                }
                
                return formattedName + extension;
            }
            
            // 如果不是纯数字，或者已经是4位或更长的数字，返回原文件名
            return fileName;
            
        } catch (e) {
            // 如果出错，返回原文件名
            return fileName;
        }
    }
}