// Prints glyph outlines of the packaged fonts as JSON, for sign-letters.mjs.
// Core Text reads the WOFF2 files and sets their variation axes, so this
// needs macOS. Input: [{"file","axes":{tag:value},"chars"}] on stdin.
import CoreText
import Foundation

struct Face: Decodable { let file: String; let axes: [String: Double]; let chars: String }
let faces = try JSONDecoder().decode([String: Face].self, from: FileHandle.standardInput.readDataToEndOfFile())
func code(_ tag: String) -> Int { tag.utf8.reduce(0) { $0 << 8 | Int($1) } }
var out: [String: [String: Any]] = [:]
for (name, face) in faces {
  let data = try Data(contentsOf: URL(fileURLWithPath: face.file))
  guard var descriptor = CTFontManagerCreateFontDescriptorFromData(data as CFData) else { fatalError("unreadable " + face.file) }
  for (tag, value) in face.axes { descriptor = CTFontDescriptorCreateCopyWithVariation(descriptor, code(tag) as CFNumber, CGFloat(value)) }
  let font = CTFontCreateWithFontDescriptor(descriptor, 1000, nil)
  var glyphs: [String: Any] = [:]
  for char in face.chars {
    var unit = Array(String(char).utf16), glyph = [CGGlyph](repeating: 0, count: 1), advance = CGSize.zero
    guard CTFontGetGlyphsForCharacters(font, &unit, &glyph, 1) else { fatalError("no glyph for \(char) in " + name) }
    CTFontGetAdvancesForGlyphs(font, .horizontal, glyph, &advance, 1)
    var path: [[Double]] = []
    // Strokes of a variable font overlap. Merge them into one outline.
    CTFontCreatePathForGlyph(font, glyph[0], nil)?.normalized(using: .winding).applyWithBlock { element in
      let type = element.pointee.type, p = element.pointee.points
      let count = type == .addQuadCurveToPoint ? 2 : type == .addCurveToPoint ? 3 : type == .closeSubpath ? 0 : 1
      path.append([Double(type.rawValue)] + (0..<count).flatMap { [Double(p[$0].x), Double(p[$0].y)] })
    }
    glyphs[String(char)] = ["advance": Double(advance.width), "path": path]
  }
  out[name] = glyphs
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: out, options: .sortedKeys))
