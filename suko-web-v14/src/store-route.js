// Resolve before the header can be tapped. Android can also advertise Linux.
export function appleDevice(device){
 var ua=device.userAgent||'';
 var platform=(device.userAgentData&&device.userAgentData.platform)||device.platform||'';
 if(/Android|CrOS/i.test(ua)||/^(Android|Chrome OS)$/i.test(platform))return false;
 return /iPhone|iPad|iPod|Macintosh|Mac OS X|AppleTV|visionOS/i.test(ua)||
        /^(Mac|iPhone|iPad|iPod|iOS|iPadOS|visionOS|tvOS)/i.test(platform);
}
