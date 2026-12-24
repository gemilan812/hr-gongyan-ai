#import <Foundation/Foundation.h>
#import <Security/Security.h>

// Key material is passed only over private pipes. One service per local host port.
int main(int argc, char **argv) {
    @autoreleasepool {
        if (argc != 3) return 1;
        NSString *service = [@"cn.gongyan.workshop.deepseek." stringByAppendingString:@(argv[1])];
        NSMutableDictionary *query = [@{(__bridge id)kSecClass:(__bridge id)kSecClassGenericPassword,
            (__bridge id)kSecAttrService:service, (__bridge id)kSecAttrAccount:@"DeepSeek"} mutableCopy];
        if (!strcmp(argv[2], "read")) {
            query[(__bridge id)kSecReturnData] = @YES;
            CFTypeRef out = NULL;
            OSStatus rc = SecItemCopyMatching((__bridge CFDictionaryRef)query, &out);
            if (rc == errSecItemNotFound) return 0;
            if (rc != errSecSuccess) return 1;
            [[NSFileHandle fileHandleWithStandardOutput] writeData:CFBridgingRelease(out)];
            return 0;
        }
        if (!strcmp(argv[2], "delete")) {
            OSStatus rc = SecItemDelete((__bridge CFDictionaryRef)query);
            return rc != errSecSuccess && rc != errSecItemNotFound;
        }
        if (strcmp(argv[2], "save")) return 1;
        NSData *data = [[NSFileHandle fileHandleWithStandardInput] readDataToEndOfFile];
        if (!data.length) return 1;
        NSDictionary *values = @{(__bridge id)kSecValueData:data};
        OSStatus rc = SecItemUpdate((__bridge CFDictionaryRef)query, (__bridge CFDictionaryRef)values);
        if (rc == errSecItemNotFound) {
            [query addEntriesFromDictionary:values];
            rc = SecItemAdd((__bridge CFDictionaryRef)query, NULL);
        }
        return rc != errSecSuccess;
    }
}
