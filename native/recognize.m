// Runs in a short-lived process. Input is a resized JPEG or PNG on stdin.
#import <Foundation/Foundation.h>
#import <Vision/Vision.h>
#import <ImageIO/ImageIO.h>
int main(void) {
  @autoreleasepool {
    NSData *input = [[NSFileHandle fileHandleWithStandardInput] readDataToEndOfFile];
    CGImageSourceRef src = CGImageSourceCreateWithData((__bridge CFDataRef)input, NULL);
    if (!src) return 2;
    NSDictionary *props = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(src, 0, NULL));
    NSInteger width = [props[(__bridge NSString *)kCGImagePropertyPixelWidth] integerValue];
    NSInteger height = [props[(__bridge NSString *)kCGImagePropertyPixelHeight] integerValue];
    if (width < 1 || height < 1 || width > 4096 || height > 4096 || width * height > 8000000) return 2;
    CGImageRef image = CGImageSourceCreateImageAtIndex(src, 0, NULL);
    CFRelease(src);
    if (!image) return 2;
    VNRecognizeTextRequest *recognize = [VNRecognizeTextRequest new];
    recognize.recognitionLevel = VNRequestTextRecognitionLevelAccurate;
    recognize.recognitionLanguages = @[@"zh-Hans", @"en-US"];
    recognize.usesLanguageCorrection = YES;
    VNImageRequestHandler *handler = [[VNImageRequestHandler alloc] initWithCGImage:image options:@{}];
    CGImageRelease(image);
    NSError *error = nil;
    if (![handler performRequests:@[recognize] error:&error]) return 3;
    NSMutableArray *lines = [NSMutableArray new];
    for (VNRecognizedTextObservation *result in recognize.results) {
      VNRecognizedText *best = [result topCandidates:1].firstObject;
      if (best.string.length) [lines addObject:best.string];
    }
    NSData *output = [NSJSONSerialization dataWithJSONObject:@{@"text":[lines componentsJoinedByString:@"\n"]} options:0 error:nil];
    [[NSFileHandle fileHandleWithStandardOutput] writeData:output];
  }
  return 0;
}
