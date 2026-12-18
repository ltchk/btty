// Deterministic local demo using macOS AVFoundation. No installation or network.
#import <Foundation/Foundation.h>
#import <AVFoundation/AVFoundation.h>
#import <CoreVideo/CoreVideo.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ImageIO/ImageIO.h>

static BOOL ensureDiagram(NSString *file, BOOL after) {
  if ([[NSFileManager defaultManager] fileExistsAtPath:file]) return YES;
  CGColorSpaceRef space=CGColorSpaceCreateDeviceRGB();
  CGContextRef c=CGBitmapContextCreate(NULL,720,480,8,720*4,space,kCGImageAlphaNoneSkipLast);
  CGColorSpaceRelease(space);
  if (!c) return NO;
  CGContextSetRGBFillColor(c,.85,.9,.93,1);CGContextFillRect(c,CGRectMake(0,0,720,480));
  CGContextSetRGBFillColor(c,.48,.6,.4,1);CGContextFillRect(c,CGRectMake(0,0,720,110));
  for(int tree=0;tree<3;tree++) {
    CGFloat x=145+tree*215;
    CGContextSetRGBFillColor(c,.94,.94,.85,1);CGContextFillRect(c,CGRectMake(x-9,90,18,190));
    CGContextSetRGBFillColor(c,.2,.24,.2,1);for(int stripe=0;stripe<4;stripe++) CGContextFillRect(c,CGRectMake(x-9,110+stripe*32,18,7));
    CGContextSetRGBFillColor(c,after?.27:.34,.52,.25,1);CGContextFillEllipseInRect(c,CGRectMake(x-92,245,184,145));
  }
  CGImageRef image=CGBitmapContextCreateImage(c);CGContextRelease(c);
  NSURL *url=[NSURL fileURLWithPath:file];CGImageDestinationRef dest=CGImageDestinationCreateWithURL((__bridge CFURLRef)url,CFSTR("public.png"),1,NULL);
  if (!dest) { CGImageRelease(image); return NO; }
  CGImageDestinationAddImage(dest,image,NULL);BOOL saved=CGImageDestinationFinalize(dest);CFRelease(dest);CGImageRelease(image);return saved;
}
int main(int argc, const char *argv[]) { @autoreleasepool {
  if (argc != 2) return 2;
  NSString *dir = [NSString stringWithUTF8String:argv[1]];
  if (![[NSFileManager defaultManager] fileExistsAtPath:dir]) [[NSFileManager defaultManager] createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
  if (!ensureDiagram([dir stringByAppendingPathComponent:@"BTTY-demo-park-before.png"],NO) || !ensureDiagram([dir stringByAppendingPathComponent:@"BTTY-demo-park-after.png"],YES)) return 1;
  NSURL *output = [NSURL fileURLWithPath:[dir stringByAppendingPathComponent:@"BTTY-demo-video.mp4"]];
  if ([[NSFileManager defaultManager] fileExistsAtPath:output.path]) { puts("Existing MP4 demo retained"); return 0; }
  NSError *error = nil;
  AVAssetWriter *writer = [[AVAssetWriter alloc] initWithURL:output fileType:AVFileTypeMPEG4 error:&error];
  if (!writer) { puts("Cannot create local demo writer"); return 1; }
  NSDictionary *settings = @{AVVideoCodecKey:AVVideoCodecTypeH264,AVVideoWidthKey:@640,AVVideoHeightKey:@360,AVVideoCompressionPropertiesKey:@{AVVideoAverageBitRateKey:@200000}};
  AVAssetWriterInput *input = [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo outputSettings:settings];
  input.expectsMediaDataInRealTime = NO;
  NSDictionary *attributes = @{(id)kCVPixelBufferPixelFormatTypeKey:@(kCVPixelFormatType_32ARGB),(id)kCVPixelBufferWidthKey:@640,(id)kCVPixelBufferHeightKey:@360,(id)kCVPixelBufferCGImageCompatibilityKey:@YES,(id)kCVPixelBufferCGBitmapContextCompatibilityKey:@YES};
  AVAssetWriterInputPixelBufferAdaptor *adaptor = [AVAssetWriterInputPixelBufferAdaptor assetWriterInputPixelBufferAdaptorWithAssetWriterInput:input sourcePixelBufferAttributes:attributes];
  [writer addInput:input];
  if (![writer startWriting]) { puts("Cannot start demo encoding"); return 1; }
  [writer startSessionAtSourceTime:kCMTimeZero];
  for (int i=0;i<20;i++) { @autoreleasepool {
    NSString *name = i<10 ? @"BTTY-demo-park-before.png" : @"BTTY-demo-park-after.png";
    NSURL *imageURL = [NSURL fileURLWithPath:[dir stringByAppendingPathComponent:name]];
    CGImageSourceRef source = CGImageSourceCreateWithURL((__bridge CFURLRef)imageURL,NULL);
    if (!source) return 1;
    CGImageRef image = CGImageSourceCreateImageAtIndex(source,0,NULL);
    CFRelease(source);
    if (!image) return 1;
    CVPixelBufferRef buffer = NULL;
    CVReturn status = CVPixelBufferCreate(kCFAllocatorDefault,640,360,kCVPixelFormatType_32ARGB,(__bridge CFDictionaryRef)attributes,&buffer);
    if (status != kCVReturnSuccess) return 1;
    CVPixelBufferLockBaseAddress(buffer,0);
    CGColorSpaceRef space = CGColorSpaceCreateDeviceRGB();
    CGContextRef context = CGBitmapContextCreate(CVPixelBufferGetBaseAddress(buffer),640,360,8,CVPixelBufferGetBytesPerRow(buffer),space,kCGImageAlphaNoneSkipFirst);
    CGColorSpaceRelease(space);
    CGContextSetRGBFillColor(context,1,1,1,1);CGContextFillRect(context,CGRectMake(0,0,640,360));
    CGContextDrawImage(context,CGRectMake(50,0,540,360),image);
    CGContextRelease(context);CGImageRelease(image);CVPixelBufferUnlockBaseAddress(buffer,0);
    NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:15];
    while (!input.readyForMoreMediaData && writer.status==AVAssetWriterStatusWriting && deadline.timeIntervalSinceNow>0) [NSThread sleepForTimeInterval:0.01];
    BOOL appended = [adaptor appendPixelBuffer:buffer withPresentationTime:CMTimeMake(i,10)];
    CVPixelBufferRelease(buffer);
    if (!appended) { puts("Demo frame encoding failed"); return 1; }
  }}
  [input markAsFinished];
  dispatch_semaphore_t done = dispatch_semaphore_create(0);
  [writer finishWritingWithCompletionHandler:^{ dispatch_semaphore_signal(done); }];
  if (dispatch_semaphore_wait(done,dispatch_time(DISPATCH_TIME_NOW,20*NSEC_PER_SEC)) != 0 || writer.status!=AVAssetWriterStatusCompleted) { puts("Demo encoding failed"); return 1; }
  puts("Deterministic H.264 schematic demo: 640x360, 20 frames, no audio");
  return 0;
}}
