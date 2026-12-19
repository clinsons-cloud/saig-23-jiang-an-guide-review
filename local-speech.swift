// Local only. No model downloads, no audio files, no API credentials.
import Foundation
import Speech
import AVFoundation
let mode = CommandLine.arguments.last ?? "check"
let installed = await DictationTranscriber.installedLocales.map { $0.identifier.replacingOccurrences(of: "-", with: "_") }
let langs = ["zh":"zh_CN","en":"en_US"].filter { installed.contains($0.value) }
if mode == "check" {
    print(langs.keys.sorted().joined(separator:","))
    exit(0)
}
guard let name = langs[mode] else { exit(2) }
let module = DictationTranscriber(locale:Locale(identifier:name),preset:.shortDictation)
let analyzer = SpeechAnalyzer(modules:[module])
let hints = AnalysisContext()
hints.contextualStrings[.general] = mode=="zh" ?
    ["巴公房子","兰陵路","黎黄陂路","汉口","平和打包厂","八七会议","詹天佑","大智门","英商电灯公司","汇丰银行","汉口商业银行","中华全国总工会","武汉中共中央机关旧址","鄱阳街"] :
    ["Bagong House","Hankou","Pinghe","Wuhan","Dazhimen","Zhan Tianyou"]
try? await analyzer.setContext(hints)
guard let fmt = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith:[module]),
    fmt.sampleRate==16000, fmt.channelCount==1, fmt.commonFormat == .pcmFormatInt16 else { exit(3) }
let raw = FileHandle.standardInput.readDataToEndOfFile()
guard (6400...576000).contains(raw.count),raw.count%2==0 else{exit(4)}
let frames = AVAudioFrameCount(raw.count / 2)
guard let pcm=AVAudioPCMBuffer(pcmFormat:fmt,frameCapacity:frames),let channel=pcm.int16ChannelData else{exit(5)}
pcm.frameLength=frames
raw.copyBytes(to:UnsafeMutableRawBufferPointer(start:channel[0],count:raw.count))
let (stream,feed)=AsyncStream<AnalyzerInput>.makeStream()
let reader=Task<String,Error>{
    var text="",partial=""
    for try await item in module.results  {
        partial=String(item.text.characters)
        if item.isFinal {text+=partial; partial=""}
    }
    return text+partial
}
do{
    feed.yield(AnalyzerInput(buffer:pcm))
    feed.finish()
    if let last = try await analyzer.analyzeSequence(stream) {try await analyzer.finalizeAndFinish(through:last)}else{exit(7)}
    let text=try await reader.value
    print(text.trimmingCharacters(in:.whitespacesAndNewlines))
}catch{exit(6)}
