// QR 코드: qrcode-generator 1.4.4 (Kazuhiko Arase, MIT)
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));


/* 쉿, 비밀의 산타 — 학생 광장 + 선생님 화면 (GitHub Pages에서 불러와 Apps Script 웹 앱 안에서 돈다) */
var CFG = window.SANTA_CFG || {};
var DEMO = !!CFG.demo;                      // 체험판: 가짜 친구들과 혼자 놀기
var IS_GAS = !!(window.google && google.script && google.script.run);
document.body.insertAdjacentHTML('afterbegin', window.SANTA_HTML || '');
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var store = {
  get: function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
  set: function (k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} }
};
/* --- 서버 부르기 --- */
function api(action, args) {
  return new Promise(function (resolve, reject) {
    if (IS_GAS) google.script.run.withSuccessHandler(function (s) { resolve(JSON.parse(s)); }).withFailureHandler(reject).api(action, args || {});
    else setTimeout(function () { try { resolve(JSON.parse(JSON.stringify(MOCK.api(action, args || {})))); } catch (e) { reject(e); } }, 200);
  });
}
function liveSync(args) {
  return new Promise(function (resolve, reject) {
    if (IS_GAS) google.script.run.withSuccessHandler(function (s) { resolve(JSON.parse(s)); }).withFailureHandler(reject).sync(args);
    else setTimeout(function () { try { resolve(JSON.parse(JSON.stringify(MOCK.sync(args)))); } catch (e) { reject(e); } }, 120);
  });
}
/* --- 앱 안 확인 창: confirm/prompt 대신 (확인 창이 막힌 브라우저에서도 동작) ---
   ask(글, 확인단추이름) → true/false,  ask(글, 단추, 처음값) → 넣은 글 또는 null */
function ask(msg, okText, input) {
  return new Promise(function (done) {
    var txt = input != null, d = document.createElement('div'); d.className = 'ask-wrap';
    d.innerHTML = '<div class="ask"><p></p>' + (txt ? '<input class="ask-in">' : '') +
      '<div class="ask-btns"><button type="button" class="ask-no">취소</button><button type="button" class="ask-ok"></button></div></div>';
    d.querySelector('p').textContent = msg; d.querySelector('.ask-ok').textContent = okText || '확인';
    var inp = d.querySelector('.ask-in'); if (inp) inp.value = input;
    function end(ok) { removeEventListener('keydown', key, true); d.remove(); done(txt ? (ok ? inp.value : null) : ok); }
    function key(e) { e.stopPropagation(); if (e.key === 'Escape') end(false); else if (e.key === 'Enter') { e.preventDefault(); end(true); } }
    d.querySelector('.ask-no').onclick = function () { end(false); };
    d.querySelector('.ask-ok').onclick = function () { end(true); };
    d.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    addEventListener('keydown', key, true); document.body.appendChild(d);
    setTimeout(function () { if (inp) { inp.focus(); inp.select(); } else d.querySelector('.ask-ok').focus(); }, 30);
  });
}
function errMsg(e) { var m = (e && e.message) || String(e); return m.replace(/^Error:\s*/, '').replace(/^Exception:\s*/, ''); }

/* ===== 그림 불러오기 ===== */
var IMG = {}, BASE = (CFG.base || './') + 'img/';
var EXT = '.webp'; // 가벼운 그림(모두 1.6MB). 못 여는 브라우저면 loadAll이 .png로 바꿔 받는다
var LIST = { bg: 'bg', tree: 'tree_tall', tree0: 'tree' };
var KINDS = ['snowman', 'reindeer', 'penguin', 'gingerbread', 'polarbear', 'elf', 'bunny', 'fox'];
KINDS.forEach(function (c) {
  for (var i = 1; i <= 4; i++) LIST[c + i] = c + '_' + i;
  for (var j = 1; j <= 3; j++) LIST[c + 'c' + j] = c + '_c' + j;
  LIST[c + 's'] = c + '_s'; // 기절(✕✕) 그림
});
for (var si = 1; si <= 4; si++) LIST['santa' + si] = 'santa_' + si; // 산타 선생님
LIST.santas = 'santa_s';
LIST.star = 'star'; // 트리 꼭대기 별
for (var oi = 1; oi <= 6; oi++) LIST['orn' + oi] = 'orn_' + oi; // 오너먼트 그림(ORN_TYPES 순서)
function loadAll(cb) {
  var keys = Object.keys(LIST), left = keys.length;
  keys.forEach(function (k) {
    var im = new Image();
    if (/^https?:/.test(BASE)) im.crossOrigin = 'anonymous'; // 사진 찍기(캔버스 저장)가 되게
    im.onload = im.onerror = function () {
      if (!im.naturalWidth && !im.png) { im.png = true; im.src = BASE + LIST[k] + '.png'; return; } // 한 번만 .png로 다시
      if (!im.naturalWidth) im = null; else if (im.png) EXT = '.png';
      IMG[k] = im; if (--left === 0) cb();
    };
    im.src = BASE + LIST[k] + EXT;
  });
}

/* ===== 세계 ===== */
var WORLD_W = 4200, GROUND = 3000, TREE_X = 2100, TREE_H = 2050, TREE_W, TREE_TOP, TREE_BR = 0.86;
var MAILBOX_X = 1150, CHAR_H = 190;
var cv = document.getElementById('cv'), ctx = cv.getContext('2d');
var cam = { x: 0, y: 0, s: 1 }, DPR = Math.min(2, window.devicePixelRatio || 1);
function resize() {
  cv.width = innerWidth * DPR; cv.height = innerHeight * DPR;
  // 세로로 약 1150 세계 픽셀이 보이게 (휴대폰 세로 화면은 조금 더 멀리)
  cam.s = cv.height / (innerWidth < innerHeight ? 1500 : 1150);
}
addEventListener('resize', resize); resize();

// 트리 모양: 높이에 따른 반폭(가지 끝까지) — 오너먼트 달 수 있는 범위
function treeHalf(y) {
  var t = (y - TREE_TOP) / (TREE_H * TREE_BR); // 0 꼭대기 → 1 맨 아래 가지
  if (t < 0.04 || t > 1) return 0;
  return TREE_W * 0.46 * Math.min(1, t * 1.02);
}

/* ===== 캐릭터 ===== */
function makeChar(kind, x, nick, isMe) {
  return { kind: kind, x: x, y: GROUND, depth: isMe ? 0 : Math.random() * 70, face: 1, nick: nick, isMe: isMe,
    state: 'idle', t: Math.random() * 10, holding: null, ladder: null, targetX: null, ai: { wait: Math.random() * 3 } };
}
var me = makeChar('snowman', 900, '', true);
var friends = [], chars = [me];
var NICKS = ['반짝이는 루돌프', '졸린 진저쿠키', '수줍은 순록', '따끈한 코코아', '신난 펭귄', '용감한 썰매', '달콤한 캔디케인', '몽글몽글 눈송이', '다정한 별', '씩씩한 호빵', '꿈꾸는 양말', '말랑한 마시멜로'];
function setupDemoFriends() { // 체험판: 가짜 친구들
  friends = NICKS.map(function (n, i) { var f = makeChar(KINDS[(i + 1) % KINDS.length], 300 + Math.random() * (WORLD_W - 600), n, false); f.no = i + 1; f.online = true; return f; });
  chars = friends.concat([me]);
}
// 진짜 반: 서버 명단으로 친구를 만든다. 접속 중인 친구만 광장에 보인다(online).
function setRoster(students) {
  var old = {}; friends.forEach(function (f) { old[f.no] = f; });
  friends = students.filter(function (s) { return s.no !== me.no && s.kind; }).map(function (s) {
    var f = old[s.no] || makeChar(s.kind, 300 + Math.random() * (WORLD_W - 600), s.nick, false);
    f.no = s.no; f.kind = s.kind; f.nick = s.nick; f.santaDone = s.santaDone; f.remote = true;
    return f;
  });
  if (!me.teacher) { // 산타 선생님: 선생님이 광장에 들어오면(online) 보인다
    var t = old[0] || makeChar('santa', TREE_X, '산타 선생님', false);
    t.no = 0; t.kind = 'santa'; t.nick = '산타 선생님'; t.santaDone = true; t.remote = true; t.teacher = true;
    friends.push(t);
  }
  chars = friends.concat([me]);
}
var ornaments = []; // {x, y, type, mine}
var ORN_TYPES = ['ball', 'bell', 'star', 'cane', 'cookie', 'sock'];

/* ===== 입력 ===== */
var keys = {};
addEventListener('keydown', function (e) {
  if (!GAME_ON || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  keys[e.key] = true;
  if (e.key === ' ') { e.preventDefault(); var b = document.getElementById('act'); if (!b.classList.contains('hidden')) b.click(); }
});
addEventListener('keyup', function (e) { keys[e.key] = false; });
function hold(id, key) {
  var b = document.getElementById(id);
  var on = function (e) { e.preventDefault(); keys[key] = true; b.classList.add('on'); };
  var off = function (e) { e.preventDefault(); keys[key] = false; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
}
hold('bL', 'ArrowLeft'); hold('bR', 'ArrowRight'); hold('bU', 'ArrowUp'); hold('bD', 'ArrowDown');
cv.addEventListener('pointerdown', function (e) {
  var wx = (e.clientX * DPR) / cam.s + cam.x, wy = (e.clientY * DPR) / cam.s + cam.y;
  if (OPEN) { // 25일: 나에게 온 오너먼트를 누르면 편지가 열린다
    var hit = ornaments.filter(function (o) { return o.forMe && Math.hypot(o.x - wx, o.y + 10 - wy) < 24 * ORN_S; })[0];
    if (hit) { openLetter(hit, e.clientX, e.clientY); return; }
  }
  if (me.ladder || me.stunT || me.rollT) return;
  if (me.snowball) {
    var tgt = chars.filter(function (c) { var fy = c.y - c.depth; return c !== me && c.online && !c.ladder && Math.abs(c.x - wx) < 75 && wy > fy - CHAR_H * 1.1 && wy < fy + 20; })[0];
    if (tgt) {
      var r = throwAt(me, tgt);
      var msg = { off: '선생님이 눈싸움을 잠시 껐어요', locked: '아직 산타 편지를 쓰는 중인 친구예요 ✉️', rest: '지금은 쉬는 중인 친구예요 🛡️', far: '너무 멀어요! 조금 더 가까이' }[r];
      if (msg) toast(msg);
      return;
    }
  }
  me.targetX = Math.max(80, Math.min(WORLD_W - 80, wx));
});

var toastT;
/* 토스트는 body에 둔다 (#game 안에 있으면 입장·선생님 화면에서 안 보임) */
function toast(m, ms) { var t = document.getElementById('toast'); if (t.parentNode !== document.body) document.body.appendChild(t); t.textContent = m; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(function () { t.style.opacity = 0; }, ms || 2600); }

/* ===== 움직임 ===== */
var WALK = 320, CLIMB = 260;
function nearTree(c) { return Math.abs(c.x - TREE_X) < treeHalf(TREE_TOP + TREE_H * 0.8) - 40; }
function ladderTop(x) { // 그 자리에서 트리 가지가 있는 가장 높은 곳
  for (var y = TREE_TOP + 60; y < GROUND; y += 10) if (Math.abs(x - TREE_X) < treeHalf(y) - 30) return y;
  return GROUND;
}
function placeLadder(c) {
  var top = ladderTop(c.x);
  c.ladder = { x: c.x, top: Math.max(top + 40, TREE_TOP + 200), bottom: GROUND };
  c.state = 'climb';
}
function leaveLadder(c) { c.ladder = null; c.y = GROUND; c.state = 'idle'; }
var ORN_S = 3.45; // 트리에 단 오너먼트 크기
function hangSpot(c) { return { x: c.x + 140, y: c.y - CHAR_H * 0.6 }; } // 사다리 오른쪽, 손이 닿는 곳
function spotFree(x, y) { return !ornaments.some(function (o) { return Math.hypot(o.x - x, o.y - y) < 140; }); }
function canHang(c) {
  if (!c.holding) return false;
  var p = hangSpot(c);
  if (Math.abs(p.x - TREE_X) > treeHalf(p.y) - 45) return false;
  return spotFree(p.x, p.y);
}
function hang(c) {
  var p = hangSpot(c);
  var o = { x: Math.round(p.x + (Math.random() - .5) * 20), y: Math.round(p.y), type: c.holding, mine: c.isMe, swing: Math.random() * 6 };
  ornaments.push(o);
  c.holding = null; c.pose = 'hang'; c.poseT = 0.6;
  if (!DEMO && c.isMe) { // 진짜 반: 자리를 서버에 저장
    var to = c.holdingTo, was = me.santaDone; c.holdingTo = null; lastBtn = '';
    api('hangLetter', { code: S.code, to: to, x: o.x, y: o.y }).then(function (r) {
      o.key = r.key; markHung(to); needPlaza = true;
      if (r.santaDone && !was) { me.santaDone = true; toast('❄️ 산타 편지 완료! 이제 눈 놀이를 할 수 있어요'); lastBtn = ''; }
      remindUnhung();
    }).catch(function (e) {
      ornaments.splice(ornaments.indexOf(o), 1); me.holding = o.type; me.holdingTo = to; lastBtn = ''; toast(errMsg(e));
    });
    return;
  }
  // 시험판: 각자 처음 다는 오너먼트를 '배정된 친구에게 쓴 산타 편지'로 친다
  if (!c.santaDone) { c.santaDone = true; checkStar(); if (c.isMe) setTimeout(function () { toast('❄️ 산타 편지 완료! 이제 눈 놀이를 할 수 있어요'); lastBtn = ''; }, 2300); }
}
var starOn = false;
function santaCount() { return DEMO ? chars.filter(function (c) { return c.santaDone; }).length : (P ? P.santaDoneCount : 0); }
function santaTotal() { return DEMO ? chars.length : (P ? P.santaTotal : 0); }
function checkStar() {
  if (!starOn && santaTotal() > 0 && santaCount() >= santaTotal()) { starOn = true; starT = 0; toast('⭐ 모두 산타 편지를 썼어요! 우리 반 별이 켜졌어요'); }
}
var starT = 0;

function update(dt) {
  // 나 (기절·굴리는 중에는 못 움직임)
  if (me.stunT || me.rollT) { me.moving = false; me.targetX = null; }
  else if (me.ladder) {
    var up = keys.ArrowUp, dn = keys.ArrowDown;
    var side = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
    if (up) me.y = Math.max(me.ladder.top + CHAR_H * 0.6, me.y - CLIMB * dt);
    if (dn) me.y += CLIMB * dt;
    if (side) { // 사다리째 옆으로 옮기기 (트리 가지 안에서만)
      var nx = me.x + side * WALK * 0.6 * dt, reachY = me.y - CHAR_H * 0.7;
      if (Math.abs(nx - TREE_X) < treeHalf(reachY) - 20 || Math.abs(nx - TREE_X) < Math.abs(me.x - TREE_X)) {
        me.x = nx; me.ladder.x = nx; me.ladder.top = Math.max(ladderTop(nx) + 40, TREE_TOP + 200);
        if (me.y < me.ladder.top + CHAR_H * 0.6) me.y = me.ladder.top + CHAR_H * 0.6;
      }
    }
    me.moving = up || dn || !!side;
    if (me.y >= GROUND) leaveLadder(me);
  } else {
    var dir = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
    if (dir) me.targetX = null;
    if (!dir && me.targetX != null) { var d = me.targetX - me.x; dir = Math.abs(d) < 8 ? 0 : Math.sign(d); if (!dir) me.targetX = null; }
    if (dir) { me.x = Math.max(80, Math.min(WORLD_W - 80, me.x + dir * WALK * dt)); me.face = dir; }
    me.moving = !!dir;
    if (keys.ArrowUp && nearTree(me) && !me.upLock && !me.snowball && !me.teacher) { placeLadder(me); me.upLock = true; }
    if (!keys.ArrowUp) me.upLock = false;
  }
  // 가짜 친구들
  friends.forEach(function (f) {
    if (!DEMO) return remoteUpdate(f, dt);
    var a = f.ai;
    if (!f.ladder && friendSnowAI(f, dt)) return;
    if (f.ladder) {
      if (a.goal == null) a.goal = f.ladder.top + CHAR_H * 0.6 + Math.random() * (GROUND - f.ladder.top - CHAR_H);
      if (!a.down) { f.y -= CLIMB * 0.8 * dt; f.moving = true; if (f.y <= a.goal) { f.y = a.goal; if (canHang(f)) hang(f); else f.holding = null; a.down = true; a.pause = 0.8; } }
      else if ((a.pause -= dt) < 0) { f.y += CLIMB * dt; f.moving = true; if (f.y >= GROUND) { leaveLadder(f); a.down = false; a.goal = null; } }
      else f.moving = false;
      return;
    }
    if (a.tx != null) {
      var d = a.tx - f.x, s = Math.sign(d);
      if (Math.abs(d) < 6) { a.tx = null; a.wait = 1 + Math.random() * 4; f.moving = false;
        if (f.holding && nearTree(f)) placeLadder(f);
      } else { f.x += s * WALK * 0.7 * dt; f.face = s; f.moving = true; }
    } else if ((a.wait -= dt) < 0) {
      var climbing = friends.filter(function (o) { return o.ladder; }).length;
      if (!f.holding && climbing < 2 && Math.random() < (f.santaDone ? 0.08 : 0.5)) f.holding = ORN_TYPES[Math.floor(Math.random() * ORN_TYPES.length)];
      a.tx = f.holding ?TREE_X + (Math.random() - .5) * TREE_W * 0.6 : 200 + Math.random() * (WORLD_W - 400);
    }
  });
  updateSnow(dt);
  chars.forEach(function (c) { c.t += dt; if (c.poseT) { c.poseT -= dt; if (c.poseT <= 0) { c.poseT = 0; c.pose = null; } } });
  // 카메라: 나를 따라감
  var vw = cv.width / cam.s, vh = cv.height / cam.s;
  var tx = me.x - vw / 2, ty = (me.ladder ? me.y - vh * 0.55 : GROUND - vh * 0.82);
  cam.x += (Math.max(0, Math.min(WORLD_W - vw, tx)) - cam.x) * Math.min(1, dt * 6);
  cam.y += (Math.min(GROUND + 200 - vh, ty) - cam.y) * Math.min(1, dt * 5);
  updateButtons();
}

/* ===== 버튼 ===== */
var lastBtn = '';
function updateButtons() {
  var a = document.getElementById('act'), b = document.getElementById('act2'), key, label = '', cls = '', label2 = '';
  // 가운데 버튼: 오너먼트를 들고 있으면 '내가 고른 오너먼트' 그림 버튼(누르면 달기),
  // 우체통 앞에서는 ✉️ 편지 쓰기. 그 밖에는 없음.
  var tip = '', orn = '';
  var key2 = '';
  if (me.stunT || me.rollT) key = 'none';
  else if (me.holding) {
    key = 'orn'; orn = me.holding; tip = '오너먼트 달기';
    cls = me.ladder ? (canHang(me) ? 'orn ready' : 'orn dim') : 'orn';
  } else if (me.ladder) key = 'none';
  else if (me.snowball) { key = 'build'; label = '⛄'; cls = 'build'; tip = '눈 쌓기'; }
  else {
    var snowCls = 'snow' + (snowUnlocked(me) ? '' : ' dim');
    if (!OPEN && !me.teacher && Math.abs(me.x - MAILBOX_X) < 130) { key = 'write'; label = '✉️'; tip = '편지 쓰기'; key2 = 'snow'; }
    else { key = 'snow'; label = '❄️'; cls = snowCls; tip = '눈 굴리기'; }
  }
  var sig = key + orn + cls + key2 + (key === 'snow' || key2 ? snowUnlocked(me) : '');
  if (sig === lastBtn) return; lastBtn = sig;
  a.title = tip; a.setAttribute('aria-label', tip);
  a.className = cls; a.dataset.k = key; a.textContent = label;
  if (orn) { var c = document.createElement('canvas'); c.width = 120; c.height = 120; drawOrn(c.getContext('2d'), orn, 60, 66, 2.1, 0); a.appendChild(c); }
  a.classList.toggle('hidden', !label && !orn);
  a.parentNode.classList.toggle('two', !!key2);
  b.dataset.k = key2; b.className = key2 ? 'snow' + (snowUnlocked(me) ? '' : ' dim') : 'hidden'; b.textContent = key2 ? '❄️' : '';
  b.title = key2 ? '눈 굴리기' : ''; b.setAttribute('aria-label', b.title);
}
function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
function doAct(k) {
  if (k === 'write') { openWrite(); }
  else if (k === 'orn') {
    if (me.ladder) { if (canHang(me)) { hang(me); toast('반짝! 오너먼트를 달았어요 ✨'); } else shake(document.getElementById('act')); }
    else if (nearTree(me)) placeLadder(me);
    else me.targetX = TREE_X + (me.x < TREE_X ? -200 : 200);
  }
  else if (k === 'snow') {
    if (!snowUnlocked(me)) { toast('산타 편지를 쓰면 눈 놀이가 열려요 🎅'); shake(document.getElementById(document.getElementById('act').dataset.k === 'snow' ? 'act' : 'act2')); }
    else startRoll(me);
  }
  else if (k === 'build') { var r = stack(me); if (r !== 'ok') { toast(r); shake(document.getElementById('act')); } }
  else if (k === 'down') me.ladderDown = true;
  else if (k === 'goTree') me.targetX = TREE_X + (me.x < TREE_X ? -200 : 200);
  else if (k === 'goMail') me.targetX = MAILBOX_X;
  lastBtn = '';
}
document.getElementById('act').onclick = function () { doAct(this.dataset.k); };
document.getElementById('act2').onclick = function () { doAct(this.dataset.k); };
// 내려가기: 자동으로 쭉 내려감
setInterval(function () { if (me.ladderDown) { if (!me.ladder) me.ladderDown = false; else keys.ArrowDown = true; } }, 50);
addEventListener('keyup', function () { if (me.ladderDown && !me.ladder) { me.ladderDown = false; keys.ArrowDown = false; } });

/* ===== 편지 쓰기: 우체통 → 친구 고르기 → 쓰기 → 오너먼트 고르기 → 들고 트리로 ===== */
var pick = 'ball', writeTo = null;
function myLetters() { return (P && P.myLetters) || []; }
function letterTo(no) { return myLetters().filter(function (l) { return l.to === no; })[0]; }
function markHung(to) { var l = letterTo(to); if (l) l.hung = true; }
function remindUnhung() {
  var n = myLetters().filter(function (l) { return !l.hung; }).length;
  if (n) setTimeout(function () { toast('📮 아직 트리에 안 건 편지가 ' + n + '통 있어요. 우체통에서 꺼내요'); }, 2600);
}
function openWrite() {
  var list = DEMO ? friends.map(function (f) { return { no: f.no, nick: f.nick, kind: f.kind }; }) : P.students.filter(function (s) { return s.no !== me.no; });
  var tgt = P && P.santaFor ? P.santaFor.no : null;
  $('wFriends').innerHTML = list.map(function (s) {
    var l = letterTo(s.no), st = !l ? '' : l.status === '보류' ? '⚠️ 고쳐 주세요' : !l.hung ? '🎄 아직 안 걸었어요' : '✉️ 보냈어요';
    return '<button class="wf' + (s.no === tgt ? ' target' : '') + '" data-no="' + s.no + '">' + (s.no === tgt ? '<span class="tag2">🎅 내가 산타!</span>' : '') +
      (s.kind ? '<img src="' + BASE + s.kind + '_1' + EXT + '" alt="">' : '<span style="font-size:38px;line-height:54px">🎁</span>') +
      '<span class="no">' + s.no + '번</span><span class="nk">' + (s.nick ? esc(s.nick) : '닉네임 정하는 중') + '</span>' +
      (st ? '<span class="st">' + st + '</span>' : '') + '</button>';
  }).join('') || '<p class="wnote">아직 닉네임을 정한 친구가 없어요.</p>';
  $('wStep1').classList.remove('hidden'); $('wStep2').classList.add('hidden');
  $('m-write').classList.remove('hidden');
}
$('wFriends').onclick = function (e) { var b = e.target.closest('.wf'); if (b) openCompose(Number(b.dataset.no)); };
$('wBack').onclick = function () { $('wStep2').classList.add('hidden'); $('wStep1').classList.remove('hidden'); };
function openCompose(no) {
  var s = DEMO ? friends.filter(function (f) { return f.no === no; })[0] : P.students.filter(function (x) { return x.no === no; })[0];
  var l = letterTo(no), santa = P && P.santaFor && P.santaFor.no === no;
  writeTo = no; pick = l ? l.orn : pick;
  $('wTo').textContent = no + '번 ' + (s ? s.nick : '') + '에게' + (santa ? ' 🎅' : '');
  $('wMemo').innerHTML = l && l.status === '보류' ? '<div class="memo-box2">선생님 부탁: ' + esc(l.memo || '편지 내용을 한 번 더 살펴봐 주세요.') + '</div>' : '';
  $('wText').value = l ? l.text : '';
  $('wSign').textContent = santa ? '— 너의 산타가 (이름은 안 보여요)' : '— ' + me.no + '번 ' + me.nick;
  $('wCount').textContent = $('wText').value.length + ' / 600';
  $('wOk').textContent = l ? (l.hung ? '고친 편지 넣기 💌' : '고치고 꺼내기 ✨') : '오너먼트로 만들기 ✨';
  drawOrnPick();
  $('wStep1').classList.add('hidden'); $('wStep2').classList.remove('hidden');
}
function drawOrnPick() {
  var box = $('ornPick'); box.innerHTML = '';
  ORN_TYPES.forEach(function (t) {
    var b = document.createElement('button'); b.className = t === pick ? 'sel' : '';
    var c = document.createElement('canvas'); c.width = 112; c.height = 112; b.appendChild(c);
    drawOrn(c.getContext('2d'), t, 56, 62, 1.7, 0);
    b.onclick = function () { pick = t; drawOrnPick(); }; box.appendChild(b);
  });
}
$('wText').addEventListener('input', function () { $('wCount').textContent = this.value.length + ' / 600'; });
$('wText').addEventListener('keydown', function (e) { e.stopPropagation(); });
$('wOk').onclick = function () {
  var text = $('wText').value.trim(), btn = this, to = writeTo, orn = pick;
  if (text.length < 10) return toast('편지를 10자 이상 써 주세요.');
  if (DEMO) { me.holding = orn; me.holdingTo = to; $('m-write').classList.add('hidden'); lastBtn = ''; return; }
  btn.disabled = true;
  api('saveLetter', { code: S.code, to: to, text: text, orn: orn }).then(function (r) {
    var l = letterTo(to);
    if (l) { l.text = text; l.orn = orn; if (l.status === '보류') l.status = '수정됨'; }
    else P.myLetters.push({ to: to, text: text, orn: orn, hung: false, status: '정상', memo: '', santa: P.santaFor && P.santaFor.no === to });
    $('m-write').classList.add('hidden');
    if (r.hung) { toast('고친 편지를 오너먼트에 쏙 넣었어요 💌'); needPlaza = true; }
    else { me.holding = orn; me.holdingTo = to; toast('편지가 오너먼트가 됐어요! 트리에 달아 줘요 🎄'); }
    lastBtn = '';
  }).catch(function (e) { toast(errMsg(e)); }).then(function () { btn.disabled = false; });
};
document.querySelectorAll('#game .modal').forEach(function (m) {
  m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('[data-close]')) m.classList.add('hidden'); });
});

/* ===== 그리기 ===== */
function drawOrn(g, type, x, y, s, swing) {
  g.save(); g.translate(x, y); g.rotate(Math.sin(swing) * 0.08); g.scale(s, s);
  var oim = IMG['orn' + (ORN_TYPES.indexOf(type) + 1)];
  if (oim) { var oh = 50, ow = oh * oim.naturalWidth / oim.naturalHeight; g.drawImage(oim, -ow / 2, -30, ow, oh); g.restore(); return; }
  g.lineWidth = 3; g.strokeStyle = '#5a3a1a';
  g.fillStyle = '#d4a017'; g.beginPath(); g.roundRect(-6, -30, 12, 9, 2); g.fill(); g.stroke();
  if (type === 'ball') { g.fillStyle = '#e5484d'; g.beginPath(); g.arc(0, -2, 19, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#f5c542'; g.lineWidth = 3; g.beginPath(); g.moveTo(-18, -4); g.quadraticCurveTo(0, 6, 18, -4); g.stroke(); }
  else if (type === 'bell') { g.fillStyle = '#f5c542'; g.beginPath(); g.moveTo(-17, 14); g.quadraticCurveTo(-16, -20, 0, -21); g.quadraticCurveTo(16, -20, 17, 14); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#c0392b'; g.beginPath(); g.arc(0, 16, 5, 0, 7); g.fill(); g.stroke(); }
  else if (type === 'star') { g.fillStyle = '#ffd84d'; g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 21; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); }
  else if (type === 'cane') { g.lineCap = 'round'; g.lineWidth = 11; g.strokeStyle = '#5a3a1a'; g.beginPath(); g.moveTo(5, 22); g.lineTo(5, -8); g.arc(-4, -8, 9, 0, Math.PI, true); g.stroke(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke(); g.setLineDash([5, 5]); g.strokeStyle = '#e5484d'; g.stroke(); g.setLineDash([]); }
  else if (type === 'cookie') { g.fillStyle = '#c98a4b'; g.beginPath(); g.moveTo(0, 18); g.bezierCurveTo(-26, 0, -14, -24, 0, -10); g.bezierCurveTo(14, -24, 26, 0, 0, 18); g.fill(); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-19, 0, -11, -16, 0, -5); g.bezierCurveTo(11, -16, 19, 0, 0, 12); g.stroke(); g.setLineDash([]); }
  else if (type === 'sock') { g.fillStyle = '#d93a3a'; g.beginPath(); g.moveTo(-11, -12); g.lineTo(-11, 7); g.quadraticCurveTo(-11, 21, 3, 21); g.lineTo(12, 21); g.quadraticCurveTo(21, 21, 21, 13); g.quadraticCurveTo(21, 5, 12, 5); g.lineTo(8, 5); g.lineTo(8, -12); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#2f8f57'; g.beginPath(); g.arc(14, 13, 4, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-14, -23, 25, 12, 5); g.fill(); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.55)'; if (type === 'ball') { g.beginPath(); g.arc(-7, -9, 4.5, 0, 7); g.fill(); }
  g.restore();
}
function drawLadder(g, l) {
  var w = 70, h = l.bottom - l.top;
  g.save(); g.translate(l.x, l.top);
  if (IMG.ladder) { g.drawImage(IMG.ladder, -w * 0.8, 0, w * 1.6, h); g.restore(); return; }
  g.lineWidth = 5; g.strokeStyle = '#4a2c14'; g.fillStyle = '#b07a43';
  for (var y = 30; y < h; y += 46) { g.beginPath(); g.roundRect(-w / 2 + 4, y, w - 8, 10, 4); g.fill(); g.stroke(); }
  [-w / 2, w / 2 - 14].forEach(function (x) { g.beginPath(); g.roundRect(x, 0, 14, h, 6); g.fill(); g.stroke(); });
  g.restore();
}
function frameOf(c) {
  var k = c.kind;
  if (c.stunT || c.ouchT > 0) return IMG[k + 's'] || IMG[k + '1'];
  if (c.rollT) return IMG[k + (2 + Math.floor(c.t * 4) % 2)];
  if (c.ladder) {
    if (c.pose === 'hang' && IMG[k + 'c3']) return IMG[k + 'c3'];
    if (IMG[k + 'c1']) return c.moving ? IMG[k + 'c' + (1 + Math.floor(c.t * 5) % 2)] : IMG[k + 'c1'];
  }
  if (c.moving) return IMG[k + (2 + Math.floor(c.t * 6.5) % 2)];
  // 4번 그림은 '오너먼트를 든 모습'이라 오너먼트를 들거나 달 때만 쓴다. 눈 던지기·쌓기는 한 발 내딛는 그림(2번).
  if (c.pose === 'throw' || c.pose === 'stack') return IMG[k + '2'];
  if (c.pose === 'hang') return IMG[k + '4']; // 4번 그림에는 빨간 구슬이 그려져 있어서, 들고 서 있을 때는 1번 그림 + 고른 오너먼트
  return IMG[k + '1'];
}
function drawChar(g, c) {
  var im = frameOf(c); if (!im) return;
  var sc = c.ladder ? 1 : (1 - c.depth / 900);
  var h = CHAR_H * sc * (PHOTO_MODE ? PHOTO_CHAR : 1), w = h * im.naturalWidth / im.naturalHeight; // 단체 사진에서는 캐릭터를 조금 크게
  var footY = c.ladder ? c.y : c.y - c.depth;
  var bob = c.moving && !c.ladder ? Math.abs(Math.sin(c.t * 13)) * 6 : Math.sin(c.t * 2.5) * 1.5;
  g.save();
  // 그림자 (발밑에 딱 붙게, 뛸 때는 작아짐)
  if (!c.ladder) { var sh = 1 - bob / 14; g.fillStyle = 'rgba(40,55,95,.28)'; g.beginPath(); g.ellipse(c.x, footY + 2, w * 0.3 * sh, 9 * sc * sh, 0, 0, 7); g.fill(); }
  g.translate(c.x + (c.stunT ? Math.sin(time * 40) * 5 : 0), footY - bob);
  if (c.immuneT) g.globalAlpha = 0.6 + Math.sin(time * 10) * 0.3; // 쉬는 중: 깜빡깜빡
  if (c.face < 0 && !c.ladder) g.scale(-1, 1);
  g.drawImage(im, -w / 2, -h + h * 0.025, w, h); // 그림 아래 투명 여백만큼 내려서 발이 바닥에 닿게
  if ((c.stunT || c.ouchT > 0) && !IMG[c.kind + 's']) drawDizzyFace(g, c, h); // 기절 그림이 없을 때만 코드로 ✕✕
  g.restore();
  drawSnowExtras(g, c, h, w, footY, bob);
  // 들고 있는 오너먼트 (사다리 위·걸을 때)
  if (c.holding && c.pose !== 'hang') {
    drawOrn(g, c.holding, c.x + (c.ladder ? 0 : c.face * w * 0.34), footY - h * (c.ladder ? 1.1 : 0.57) - bob, 2.0 * sc, c.t * 3);
  }
  // 닉네임
  g.save(); g.font = (PHOTO_MODE ? 38 : c.isMe ? 30 : 24) * sc + 'px Jua, sans-serif'; g.textAlign = 'center';
  var label = c.isMe && !PHOTO_MODE ? '나 · ' + c.nick : c.nick, ty = footY - h - 14;
  var tw = g.measureText(label).width + 22;
  g.fillStyle = c.kind === 'santa' ? 'rgba(180,120,10,.92)' : c.isMe && !PHOTO_MODE ? 'rgba(212,58,58,.92)' : 'rgba(15,31,61,.6)';
  var lk = PHOTO_MODE ? 1.5 : 1; // 단체 사진은 이름표도 크게
  g.beginPath(); g.roundRect(c.x - tw / 2, ty - 30 * sc * lk, tw, 38 * sc * lk, 19 * sc * lk); g.fill();
  g.fillStyle = '#fff'; g.fillText(label, c.x, ty - 2 * sc * lk);
  g.restore();
}
function drawMailbox(g) {
  var x = MAILBOX_X, y = GROUND - 10;
  g.save(); g.translate(x, y); g.lineWidth = 5; g.strokeStyle = '#4a1d1d';
  g.fillStyle = '#6b4226'; g.fillRect(-9, -110, 18, 110); g.strokeRect(-9, -110, 18, 110);
  g.fillStyle = '#d43a3a'; g.beginPath(); g.roundRect(-60, -230, 120, 125, [50, 50, 10, 10]); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, -224, 58, 16, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#f5c542'; g.beginPath(); g.roundRect(-34, -175, 68, 12, 6); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.font = '30px Jua'; g.textAlign = 'center'; g.fillText('우체통', 0, -128);
  g.restore();
}
var stars = Array.from({ length: 90 }, function () { return { x: Math.random() * WORLD_W, y: Math.random() * (GROUND - 900), r: 1 + Math.random() * 2.5, p: Math.random() * 6 }; });
var snow = Array.from({ length: 140 }, function () { return { x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 3, s: 20 + Math.random() * 50 }; });
var time = 0, DT = 0;
var PHOTO_MODE = false, PHOTO_CHAR = 1.7;
function draw(g, V) {
  g = g || ctx; V = V || { x: cam.x, y: cam.y, s: cam.s, W: cv.width, H: cv.height };
  var s = V.s, vw = V.W / s, vh = V.H / s, CX = V.x, CY = V.y;
  g.setTransform(1, 0, 0, 1, 0, 0);
  // 하늘 (세계 좌표 기준: 위로 올라갈수록 깊은 밤)
  g.setTransform(s, 0, 0, s, -CX * s, -CY * s);
  var sky = g.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#070d24'); sky.addColorStop(0.55, '#1e2d5c'); sky.addColorStop(1, '#4a5d92');
  g.fillStyle = sky; g.fillRect(CX - 10, CY - 10, vw + 20, vh + 20);
  // 별
  stars.forEach(function (st) { g.globalAlpha = 0.5 + Math.sin(time * 2 + st.p) * 0.4; g.fillStyle = '#fff'; g.beginPath(); g.arc(st.x, st.y + CY * 0.6, st.r, 0, 7); g.fill(); });
  g.globalAlpha = 1;
  // 먼 배경(천천히 움직임)
  if (BGF) {
    var bh = 1000, bw = bh * BGF.width / BGF.height, px = CX * 0.45;
    for (var bx = Math.floor(px / bw) * bw - bw; bx < px + vw + bw; bx += bw) {
      g.drawImage(BGF, bx + CX - px, GROUND - bh + 120, bw + 2, bh);
    }
  }
  // 눈 바닥 (위쪽은 배경 눈밭과 부드럽게 이어지게)
  var gg = g.createLinearGradient(0, GROUND - 190, 0, GROUND + 10);
  gg.addColorStop(0, 'rgba(233,241,251,0)'); gg.addColorStop(0.55, 'rgba(233,241,251,.85)'); gg.addColorStop(1, '#e9f1fb');
  g.fillStyle = gg; g.fillRect(CX - 10, GROUND - 190, vw + 20, 200);
  g.fillStyle = '#e9f1fb'; g.fillRect(CX - 10, GROUND + 9, vw + 20, Math.max(400, CY + vh - GROUND));
  g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(TREE_X, GROUND + 10, TREE_W * 0.55, 50, 0, 0, 7); g.fill();
  // 트리
  if (IMG.tree) g.drawImage(IMG.tree, TREE_X - TREE_W / 2, TREE_TOP, TREE_W, TREE_H);
  // 꼭대기 별: 모두 산타 편지를 쓰면 켜진다
  g.save(); g.translate(TREE_X, TREE_TOP + 30);
  if (starOn) {
    if (!V.photo) starT += DT;
    var pulse = 1 + Math.sin(time * 3) * 0.06 + Math.max(0, 0.5 - starT) * 0.8; // 켜지는 순간 크게 반짝
    g.save(); g.rotate(time * 0.25); g.globalAlpha = 0.35 + Math.sin(time * 2) * 0.1; g.fillStyle = '#fff3b0';
    for (var k = 0; k < 12; k++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(-8, 0); g.lineTo(0, -230); g.lineTo(8, 0); g.fill(); }
    g.restore(); g.scale(pulse, pulse);
    g.shadowColor = '#ffe066'; g.shadowBlur = 70; g.fillStyle = '#ffd84d'; g.strokeStyle = '#a8790f';
  } else {
    g.fillStyle = 'rgba(190,198,212,.75)'; g.strokeStyle = '#6b7280';
  }
  var simg = starOn ? IMG.star : (STAR_DIM || IMG.star);
  if (simg) { // 제미나이 별 그림: 꺼졌을 때는 어둡게 바랜 그림, 켜지면 원래 금색 + 빛
    var sh2 = 250, sw2 = sh2 * (simg.naturalWidth || simg.width) / (simg.naturalHeight || simg.height);
    if (!starOn) g.shadowBlur = 0;
    g.drawImage(simg, -sw2 / 2, -sh2 * 0.55, sw2, sh2);
  } else {
    g.lineWidth = 5; g.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 40 : 95; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill(); g.stroke();
  }
  g.restore();
  // 오너먼트
  ornaments.forEach(function (o) {
    g.save();
    if (OPEN) {
      if (o.forMe && !o.read) { // 아직 안 연 내 편지: 크게 반짝
        var pl = 0.5 + Math.sin(time * 4 + o.swing) * 0.5;
        g.fillStyle = 'rgba(255,236,140,' + (0.25 + pl * 0.25) + ')'; g.beginPath(); g.arc(o.x, o.y, 30 * ORN_S + pl * 12, 0, 7); g.fill();
        g.shadowColor = o.santa ? '#ffd84d' : '#fff3b0'; g.shadowBlur = 40 + pl * 40;
      } else if (o.forMe) { g.shadowColor = '#fff3b0'; g.shadowBlur = 14; }
      else g.globalAlpha = 0.6;
    } else if (o.mine) { g.shadowColor = '#fff3b0'; g.shadowBlur = 24; }
    drawOrn(g, o.type, o.x, o.y, ORN_S, time * 1.5 + o.swing);
    g.restore();
    if (OPEN && o.forMe) { // 작은 편지 표시
      g.save(); g.font = (o.read ? 40 : 52) + 'px sans-serif'; g.textAlign = 'center'; g.globalAlpha = o.read ? 0.6 : 1;
      g.fillText(o.read ? '✅' : (o.santa ? '🎅' : '💌'), o.x + 22 * ORN_S * 0.9, o.y - 18 * ORN_S * 0.9); g.restore();
    }
  });
  drawMailbox(g);
  drawSnowWorld(g);
  // 사다리 → 캐릭터 (깊이 순서)
  chars.forEach(function (c) { if (c.ladder && (c.isMe || c.online)) drawLadder(g, c.ladder); });
  chars.filter(function (c) { return c.isMe || c.online; }).sort(function (a, b) { return (a.ladder ? 1 : 0) - (b.ladder ? 1 : 0) || (b.depth - a.depth); }).forEach(function (c) { drawChar(g, c); });
  drawSnowFx(g);
  // 달 자리 미리보기
  if (!V.photo && me.ladder && me.holding) {
    var p = hangSpot(me), ok = canHang(me);
    g.save(); g.setLineDash([8, 8]); g.lineWidth = 4; g.strokeStyle = ok ? '#fff3b0' : 'rgba(255,120,120,.9)';
    g.beginPath(); g.arc(p.x, p.y, 78, 0, 7); g.stroke(); g.restore();
  }
  if (V.photo) return;
  // 내리는 눈 (화면 기준)
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(255,255,255,.85)';
  snow.forEach(function (f) { f.y += (0.025 + f.s / 1400) * DT; if (f.y > 1) f.y = 0; g.beginPath(); g.arc((f.x * cv.width + Math.sin(time + f.y * 9) * 20 - CX * s * 0.2) % cv.width + (f.x * cv.width - CX * s * 0.2 < 0 ? cv.width : 0), f.y * cv.height, f.r * DPR, 0, 7); g.fill(); });
  var ctag = document.getElementById('countTag');
  var narrow = innerWidth < 640;
  if (OPEN) { var mineL = ornaments.filter(function (o) { return o.forMe; }); ctag.textContent = '💌 ' + (narrow ? '' : '읽은 편지 ') + mineL.filter(function (o) { return o.read; }).length + ' / ' + mineL.length; }
  else ctag.textContent = (starOn ? '⭐ ' : '🎅 ') + (narrow ? '' : '산타 편지 ') + santaCount() + ' / ' + santaTotal();
}
var last = 0;
function loop(ts) {
  var dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; time += dt; DT = dt;
  update(dt); draw(); requestAnimationFrame(loop);
}
/* ===== 배경음악: 오르골 + 썰매 종 + 작은 종 (웹 오디오로 직접 연주) ===== */
// 곡: 직접 만든 '눈 오는 광장', 옛 캐롤(징글벨 1857, 고요한 밤 1818, 위 위시 유 어 메리 크리스마스 - 전래)
// 음: [미디 번호, 박자] (0 = 쉼표)
var SONGS = [
  { name: '눈 오는 광장', beat: 0.5, bar: 4, sleigh: false,
    mel: [[76,1],[79,1],[81,1],[79,1],[76,1],[74,1],[72,2],[74,1],[76,1],[79,1],[76,1],[74,4],
          [76,1],[79,1],[81,1],[84,1],[83,1],[81,1],[79,2],[81,1],[79,1],[76,1],[74,1],[72,4]],
    bass: [48,45,53,43,48,52,53,48] },
  { name: '징글벨', beat: 0.4, bar: 4, sleigh: true,
    mel: [[76,1],[76,1],[76,2],[76,1],[76,1],[76,2],[76,1],[79,1],[72,1.5],[74,.5],[76,4],
          [77,1],[77,1],[77,1.5],[77,.5],[77,1],[76,1],[76,1],[76,.5],[76,.5],[76,1],[74,1],[74,1],[76,1],[74,2],[79,2],
          [76,1],[76,1],[76,2],[76,1],[76,1],[76,2],[76,1],[79,1],[72,1.5],[74,.5],[76,4],
          [77,1],[77,1],[77,1.5],[77,.5],[77,1],[76,1],[76,1],[76,.5],[76,.5],[79,1],[79,1],[77,1],[74,1],[72,4]],
    bass: [48,48,48,48,53,48,50,43,48,48,48,48,53,48,43,48] },
  { name: '눈 오는 광장', ref: 0 },
  { name: '고요한 밤', beat: 0.27, bar: 6, sleigh: false,
    mel: [[67,3],[69,1],[67,2],[64,6],[67,3],[69,1],[67,2],[64,6],[74,4],[74,2],[71,6],[72,4],[72,2],[67,6],
          [69,4],[69,2],[72,3],[71,1],[69,2],[67,3],[69,1],[67,2],[64,6],[69,4],[69,2],[72,3],[71,1],[69,2],[67,3],[69,1],[67,2],[64,6],
          [74,4],[74,2],[77,3],[74,1],[71,2],[72,6],[76,6],[72,2],[67,2],[64,2],[67,3],[65,1],[62,2],[60,12]],
    bass: [48,48,48,48,43,43,48,48,53,53,48,48,53,53,48,48,43,43,48,48,48,43,48,48] },
  { name: '위 위시 유 어 메리 크리스마스', beat: 0.42, bar: 3, sleigh: true, pickup: 1,
    mel: [[67,1],[72,1],[72,.5],[74,.5],[72,.5],[71,.5],[69,1],[69,1],[69,1],[74,1],[74,.5],[76,.5],[74,.5],[72,.5],[71,1],[67,1],[67,1],
          [76,1],[76,.5],[77,.5],[76,.5],[74,.5],[72,1],[69,1],[67,.5],[67,.5],[69,1],[74,1],[71,1],[72,2],[0,1]],
    bass: [48,53,50,43,48,53,43,48] }
];
var AC = null, MASTER = null, musicOn = true, songI = 0, songTimer = null, NOISE = null;
try { musicOn = localStorage.getItem('santa-music') !== 'off'; } catch (e) {}
function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function musicBox(m, t, v) { // 오르골: 맑은 소리 + 위 배음, 빠르게 사라짐
  [[1, 'sine', 1], [2, 'sine', 0.25], [3.01, 'triangle', 0.08]].forEach(function (p) {
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = p[1]; o.frequency.value = hz(m) * p[0];
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * p[2], t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(g); g.connect(MASTER); o.start(t); o.stop(t + 1.5);
  });
}
function bassNote(m, t, d) {
  var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = hz(m);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(MASTER); o.start(t); o.stop(t + d + 0.05);
}
function sleighBell(t, v) { // 썰매 방울: 아주 높은 잡음을 짧게
  if (!NOISE) { NOISE = AC.createBuffer(1, AC.sampleRate * 0.3, AC.sampleRate); var d = NOISE.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  var s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NOISE; f.type = 'highpass'; f.frequency.value = 7000;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  s.connect(f); f.connect(g); g.connect(MASTER); s.start(t); s.stop(t + 0.15);
}
function chime(t, m) { // 작은 종: 맑게 오래 울림
  [[1, 0.05], [2.76, 0.02], [5.4, 0.01]].forEach(function (p) {
    var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = hz(m) * p[0];
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p[1], t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
    o.connect(g); g.connect(MASTER); o.start(t); o.stop(t + 2.6);
  });
}
function playSong() {
  if (!AC || !musicOn) return;
  var sg = SONGS[songI]; if (sg.ref != null) sg = SONGS[sg.ref];
  var t0 = AC.currentTime + 0.15, t = t0, b = sg.beat;
  sg.mel.forEach(function (n) { if (n[0]) musicBox(n[0], t, 0.13); t += n[1] * b; });
  var total = t - t0, barLen = sg.bar * b, bt = t0 + (sg.pickup || 0) * b;
  sg.bass.forEach(function (r, i) {
    var bs = bt + i * barLen;
    bassNote(r, bs, barLen * 0.9);
    if (sg.bar === 4) bassNote(r + 7, bs + 2 * b, barLen * 0.45);
    if (i % 2 === 0) chime(bs, 96 + [0, 4, 7][i % 3]);
  });
  if (sg.sleigh) for (var x = t0; x < t0 + total; x += b) sleighBell(x, 0.05);
  else for (var y = bt; y < t0 + total; y += barLen) sleighBell(y, 0.025);
  songI = (songI + 1) % SONGS.length;
  songTimer = setTimeout(playSong, (total + 2.5) * 1000);
}
function startMusic() {
  if (!musicOn) return;
  if (!AC) {
    var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    AC = new C(); MASTER = AC.createGain(); MASTER.gain.value = 0.45; MASTER.connect(AC.destination);
  }
  var go = function () { if (AC.state === 'running' && musicOn && !songTimer) playSong(); };
  if (AC.state !== 'running') { var p = AC.resume(); if (p && p.then) p.then(go, function () {}); } else go();
}
function setMusic(on) {
  musicOn = on; try { localStorage.setItem('santa-music', on ? 'on' : 'off'); } catch (e) {}
  document.getElementById('soundBtn').textContent = on ? '🔔' : '🔕';
  if (on) startMusic();
  else { clearTimeout(songTimer); songTimer = null; if (AC) { MASTER.disconnect(); MASTER = AC.createGain(); MASTER.gain.value = 0.45; MASTER.connect(AC.destination); } }
}
document.getElementById('soundBtn').textContent = musicOn ? '🔔' : '🔕';
document.getElementById('soundBtn').onclick = function (e) {
  e.stopPropagation();
  var playing = AC && AC.state === 'running' && songTimer;
  if (musicOn && !playing) startMusic(); else setMusic(!musicOn);
};
// 브라우저 규칙: 사용자가 화면을 '누르고 뗄 때'(휴대폰은 손을 뗄 때) 소리를 켤 수 있다.
// 소리가 실제로 켜질 때까지 매번 다시 시도한다.
var UNLOCK = ['pointerdown', 'pointerup', 'touchend', 'mousedown', 'click', 'keydown'];
function tryUnlock(e) {
  if (e && e.target && e.target.id === 'soundBtn') return; // 종 버튼은 자기 일을 한다
  if (AC && AC.state === 'running' && songTimer) { UNLOCK.forEach(function (ev) { removeEventListener(ev, tryUnlock, true); }); return; }
  startMusic();
}
UNLOCK.forEach(function (ev) { addEventListener(ev, tryUnlock, true); });

/* ===== 눈 놀이: 산타 편지를 다 쓴 친구만 ===== */
var ROLL_T = 1.2, STUN_T = 5, IMMUNE_T = 10, HITS_MAX = 10, THROW_CD = 1, THROW_RANGE = 900;
var STAGES = [30, 20, 10]; // 몸통 → 가운데 → 머리
var STAGE_NAME = ['몸통', '가운데', '머리'], SM_TOTAL = 60, SM_MAX = 12;
var fightOn = true;           // 선생님 스위치
var balls = [];               // 날아가는 눈덩이
var bits = [];                // 맞을 때 튀는 눈가루
var snowmen = [];             // { x, n, deco, makers: {} }
var DECO = {
  hat: ['santa', 'beanie', 'earmuff', 'top', 'none'],
  scarf: ['#d64a8e', '#f0762c', '#3fae4a', '#3a7bd5', '#d43a3a'],
  arms: ['up', 'wave', 'down'], btn: ['#2b2b2b', '#c0392b', '#3a7bd5']
};
function randDeco() {
  function r(a) { return a[Math.floor(Math.random() * a.length)]; }
  return { hat: r(DECO.hat), scarf: r(DECO.scarf), arms: r(DECO.arms), btn: r(DECO.btn), hatColor: r(['#d43a3a', '#2f8f57', '#3a7bd5', '#8e44ad']) };
}
function snowUnlocked(c) { return !!c.santaDone; }
function canBeHit(c) { return snowUnlocked(c) && !c.stunT && !c.immuneT && !c.ladder; }

// 굴리기 시작
function startRoll(c) {
  if (c.rollT || c.snowball || c.holding || c.ladder || c.stunT) return false;
  c.rollT = ROLL_T; c.moving = false; c.targetX = null; return true;
}
// 던지기
function throwAt(c, t) {
  if (!c.snowball) return 'none';
  if (c.throwCd > 0) return 'cd';
  if (!fightOn) return 'off';
  if (!snowUnlocked(t)) return 'locked';
  if (!canBeHit(t)) return 'rest';
  if (Math.abs(t.x - c.x) > THROW_RANGE) return 'far';
  c.snowball = false; c.throwCd = THROW_CD; c.face = t.x >= c.x ? 1 : -1; c.pose = 'throw'; c.poseT = 0.3;
  if (!DEMO && c.isMe) pushEv({ id: Math.random().toString(36).slice(2, 10), k: 't', to: t.no });
  balls.push({ from: c, to: t, x0: c.x + c.face * 50, y0: c.y - c.depth - CHAR_H * 0.6, t: 0, dur: 0.35 + Math.abs(t.x - c.x) / 2600 });
  return 'ok';
}
var OUCH_T = 0.7; // 1~9번째 맞았을 때 ✕✕ 얼굴이 보이는 시간(초)
function hitsMax(c) { return c.kind === 'santa' ? 20 : HITS_MAX; } // 산타 선생님은 20번 맞아야 어질어질
function hitChar(t, from) {
  for (var i = 0; i < 14; i++) bits.push({ x: t.x, y: t.y - t.depth - CHAR_H * 0.55, vx: (Math.random() - .5) * 420, vy: -Math.random() * 380, life: 0.6 });
  if (canBeHit(t)) t.ouchT = OUCH_T; // 맞으면 잠깐 ✕✕ 얼굴 (별·멈춤은 10번째에만)
  if (!DEMO && !t.isMe) return; // 진짜 반: 맞은 횟수는 맞은 친구 화면이 센다
  if (!canBeHit(t)) return;
  t.hits = (t.hits || 0) + (from && from.kind === 'santa' ? 5 : 1); t.hitAgo = 0; t.hitFlash = 0.25; // 산타 선생님 눈덩이는 5배
  if (t.hits >= hitsMax(t)) {
    t.hits = 0; t.stunT = STUN_T; t.snowball = false; t.rollT = 0; t.targetX = null; t.moving = false;
    if (t.isMe) toast(t.kind === 'santa' ? '으앗! 산타 선생님도 5초 동안 어질어질… 💫' : '으앗! 5초 동안 어질어질… 💫');
  }
}
// 쌓기: 가까운 짓다 만 눈사람에 보태거나, 새 자리를 만든다
function siteOk(x) {
  if (Math.abs(x - TREE_X) < TREE_W * 0.32) return '트리 앞에는 눈사람을 만들 수 없어요';
  if (Math.abs(x - MAILBOX_X) < 200) return '우체통 앞에는 만들 수 없어요';
  if (x < 150 || x > WORLD_W - 150) return '여기는 너무 끝이에요';
  if (snowmen.some(function (s) { return Math.abs(s.x - x) < 230; })) return '옆 눈사람과 너무 가까워요';
  if (snowmen.length >= SM_MAX) return '광장에 눈사람이 가득 찼어요';
  return '';
}
function nearSite(c) {
  var best = null;
  snowmen.forEach(function (s) { if (s.n < SM_TOTAL && Math.abs(s.x - c.x) < 170 && (!best || Math.abs(s.x - c.x) < Math.abs(best.x - c.x))) best = s; });
  return best;
}
function stack(c) {
  if (!c.snowball) return 'none';
  var s = nearSite(c);
  if (!DEMO && c.isMe) { // 진짜 반: 서버가 세고, 다음 sync 때 모두에게 보인다
    if (!s) { var why0 = siteOk(c.x); if (why0) return why0; }
    c.snowball = false; c.pose = 'stack'; c.poseT = 0.35;
    pendingStacks.push({ x: s ? s.x : Math.round(c.x) });
    var inc = c.kind === 'santa' ? 5 : 1; // 산타 선생님은 5배
    if (s) { s.n = Math.min(SM_TOTAL, s.n + inc); s.pop = 0.25; } else snowmen.push({ id: 'tmp', x: Math.round(c.x), n: inc, pop: 0.25, tmp: true });
    return 'ok';
  }
  if (!s) { var why = siteOk(c.x); if (why) return why; s = { x: c.x, n: 0, deco: null, makers: {}, pop: 0 }; snowmen.push(s); }
  c.snowball = false; c.pose = 'stack'; c.poseT = 0.35;
  s.n++; s.makers[c.nick] = 1; s.pop = 0.25;
  if (s.n >= SM_TOTAL) {
    s.doneT = 0;
    var cnt = Object.keys(s.makers).length;
    if (c.isMe) openDeco(s, cnt);
    else { s.deco = randDeco(); if (Math.abs(me.x - s.x) < 1200) toast('⛄ 눈사람 완성! 함께 만든 친구 ' + cnt + '명'); }
  }
  return 'ok';
}
function stageOf(n) { return n < 30 ? 0 : n < 50 ? 1 : 2; }

// 완성한 친구가 꾸밈 3개 중 하나 고르기 (고르기 전에는 무작위 꾸밈으로 보임)
function openDeco(s, cnt) {
  s.deco = randDeco();
  var box = document.getElementById('decoPick'); box.innerHTML = '';
  for (var i = 0; i < 3; i++) (function (d) {
    var b = document.createElement('button'), c = document.createElement('canvas'); c.width = 208; c.height = 280; b.appendChild(c);
    var g = c.getContext('2d'); g.translate(104, 272); g.scale(0.78, 0.78); drawSnowman(g, { n: SM_TOTAL, deco: d }, 0, 0, true);
    b.onclick = function () { s.deco = d; s.doneT = 0; s.picked = true; if (!DEMO) pendingDeco = { id: s.id, deco: d }; document.getElementById('m-deco').classList.add('hidden'); toast('⛄ 눈사람 완성! 함께 만든 친구 ' + cnt + '명'); };
    box.appendChild(b);
  })(randDeco());
  document.getElementById('m-deco').classList.remove('hidden');
}

/* --- 그리기 --- */
var SM_R = [78, 56, 42]; // 몸통·가운데·머리 반지름
function drawBall(g, x, y, r) {
  var gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#eef4fc'); gr.addColorStop(1, '#c9d8ee');
  g.fillStyle = gr; g.strokeStyle = '#6b7fa3'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
}
function drawSnowman(g, s, x, y, big) {
  var done = s.n >= SM_TOTAL, st = stageOf(s.n);
  var prog = [Math.min(1, s.n / 30), Math.min(1, Math.max(0, (s.n - 30) / 20)), Math.min(1, Math.max(0, (s.n - 50) / 10))];
  var rs = SM_R.map(function (R, i) { return prog[i] > 0 ? R * (0.35 + 0.65 * Math.sqrt(prog[i])) : 0; });
  var pop = s.pop ? 1 + s.pop * 0.3 : 1;
  g.save(); g.translate(x, y);
  if (!big) { g.fillStyle = 'rgba(40,55,95,.22)'; g.beginPath(); g.ellipse(0, 2, (rs[0] || 20) * 1.1, 12, 0, 0, 7); g.fill(); }
  var cy = 0, centers = [];
  for (var i = 0; i < 3; i++) {
    if (!rs[i]) break;
    var r = rs[i] * (i === st && !done ? pop : 1);
    cy -= r * (i === 0 ? 1 : 0.85); centers.push([cy, r]); cy -= r * 0.85;
  }
  var d = done && s.deco;
  // 팔 (가운데 몸에 꽂음)
  if (d && centers[1]) {
    var my = centers[1][0], mr = centers[1][1];
    g.strokeStyle = '#6b4226'; g.lineCap = 'round';
    [-1, 1].forEach(function (sd) {
      var ay = d.arms === 'up' ? -55 : d.arms === 'down' ? 30 : (sd > 0 ? -55 : 20);
      g.lineWidth = 6; g.beginPath(); g.moveTo(sd * mr * 0.8, my); g.lineTo(sd * (mr + 62), my + ay); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(sd * (mr + 40), my + ay * 0.65); g.lineTo(sd * (mr + 52), my + ay * 0.65 - 18); g.stroke();
    });
  }
  centers.forEach(function (c) { drawBall(g, 0, c[0], c[1]); });
  if (d) {
    var head = centers[2], mid = centers[1], body = centers[0];
    g.fillStyle = d.btn; [mid, body].forEach(function (c) { for (var k = -1; k <= 1; k++) { g.beginPath(); g.arc(0, c[0] + k * c[1] * 0.38, 6, 0, 7); g.fill(); } });
    var hy = head[0], hr = head[1];
    g.fillStyle = '#222'; [-1, 1].forEach(function (sd) { g.beginPath(); g.arc(sd * hr * 0.32, hy - hr * 0.15, 5, 0, 7); g.fill(); });
    for (var m = -2; m <= 2; m++) { g.beginPath(); g.arc(m * 7, hy + hr * 0.42 - (2 - Math.abs(m)) * 2.5, 2.6, 0, 7); g.fill(); }
    g.fillStyle = '#f08a24'; g.strokeStyle = '#a0521a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-2, hy - 4); g.lineTo(30, hy + 3); g.lineTo(-2, hy + 8); g.closePath(); g.fill(); g.stroke();
    // 목도리
    g.fillStyle = d.scarf; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2;
    var sy = hy + hr * 0.92;
    g.beginPath(); g.roundRect(-hr * 1.02, sy - 9, hr * 2.04, 18, 9); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(hr * 0.25, sy, 17, 48, 6); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; for (var q = 0; q < 3; q++) g.fillRect(hr * 0.25, sy + 12 + q * 12, 17, 4);
    // 모자
    var top = hy - hr;
    if (d.hat === 'santa') {
      g.fillStyle = '#d43a3a'; g.beginPath(); g.moveTo(-hr * 0.85, top + 10); g.quadraticCurveTo(0, top - hr * 1.3, hr * 1.1, top - hr * 0.2); g.lineTo(hr * 0.85, top + 10); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(hr * 1.12, top - hr * 0.2, 11, 0, 7); g.fill(); g.beginPath(); g.roundRect(-hr * 0.95, top + 2, hr * 1.9, 16, 8); g.fill();
    } else if (d.hat === 'beanie') {
      g.fillStyle = d.hatColor; g.beginPath(); g.arc(0, top + 14, hr * 0.82, Math.PI, 0); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(0, top + 14 - hr * 0.82, 10, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-hr * 0.85, top + 8, hr * 1.7, 12);
    } else if (d.hat === 'earmuff') {
      g.strokeStyle = '#333'; g.lineWidth = 5; g.beginPath(); g.arc(0, hy - 4, hr * 0.98, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      g.fillStyle = d.hatColor; [-1, 1].forEach(function (sd) { g.beginPath(); g.arc(sd * hr * 0.95, hy - 2, 13, 0, 7); g.fill(); });
    } else if (d.hat === 'top') {
      g.fillStyle = '#2b2b2b'; g.fillRect(-hr * 0.55, top - 46, hr * 1.1, 52); g.fillRect(-hr * 0.85, top + 2, hr * 1.7, 9);
      g.fillStyle = d.hatColor; g.fillRect(-hr * 0.55, top - 8, hr * 1.1, 9);
    }
  }
  // 반짝 (완성 직후)
  if (done && s.doneT != null && s.doneT < 1.5 && !big) {
    g.globalAlpha = 1 - s.doneT / 1.5; g.fillStyle = '#fff3b0';
    for (var k2 = 0; k2 < 8; k2++) { var a = k2 * Math.PI / 4 + s.doneT, rr = 90 + s.doneT * 120; g.beginPath(); g.arc(Math.cos(a) * rr, cy * 0.5 + Math.sin(a) * rr, 8, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  g.restore();
  // 진행 막대
  if (!done && !big) {
    var need = STAGES[st], have = s.n - [0, 30, 50][st], label = STAGE_NAME[st] + ' ' + have + '/' + need;
    g.save(); g.font = '24px Jua, sans-serif'; g.textAlign = 'center';
    var by = y + cy - 24, bw = 150;
    g.fillStyle = 'rgba(15,31,61,.65)'; g.beginPath(); g.roundRect(x - bw / 2, by - 52, bw, 58, 14); g.fill();
    g.fillStyle = '#fff'; g.fillText(label, x, by - 24);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.roundRect(x - bw / 2 + 12, by - 16, bw - 24, 10, 5); g.fill();
    g.fillStyle = '#9ec5f2'; g.beginPath(); g.roundRect(x - bw / 2 + 12, by - 16, Math.max(10, (bw - 24) * have / need), 10, 5); g.fill();
    g.restore();
  }
}
// 굴리는 중·들고 있는 눈덩이, 기절 별, 맞은 횟수
function drawSnowExtras(g, c, h, w, footY, bob) {
  if (c.rollT) {
    var p = 1 - c.rollT / ROLL_T, r = 10 + p * 20, bx = c.x + c.face * (w * 0.42 + r * 0.5);
    g.save(); g.translate(bx, footY - r); g.rotate(p * 12 * c.face); drawBall(g, 0, 0, r);
    g.strokeStyle = 'rgba(107,127,163,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r * 0.6, 0, 2); g.stroke(); g.restore();
  }
  if (c.snowball) drawBall(g, c.x + (c.moving ? c.face * w * 0.34 : 0), footY - h * 0.57 - bob, 27);
  if (c.stunT) {
    var hy = footY - h - 4;
    for (var i = 0; i < 4; i++) {
      var a = time * 5 + i * Math.PI / 2;
      g.save(); g.translate(c.x + Math.cos(a) * 50, hy + Math.sin(a) * 14); g.fillStyle = '#ffd84d'; g.strokeStyle = '#a8790f'; g.lineWidth = 2; g.beginPath();
      for (var j = 0; j < 10; j++) { var aa = -Math.PI / 2 + j * Math.PI / 5, rr = j % 2 ? 5 : 12; g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
      g.closePath(); g.fill(); g.stroke(); g.restore();
    }
  }
  if (c.hits && !c.stunT && !c.immuneT) {
    g.save(); g.font = '22px Jua, sans-serif'; g.textAlign = 'center';
    var ty2 = footY - h - 62;
    g.fillStyle = c.hits >= hitsMax(c) * 0.7 ? 'rgba(212,58,58,.92)' : 'rgba(58,123,213,.9)';
    g.beginPath(); g.roundRect(c.x - 40, ty2 - 22, 80, 30, 15); g.fill();
    g.fillStyle = '#fff'; g.fillText('❄ ' + c.hits + '/' + hitsMax(c), c.x, ty2);
    g.restore();
  }
}
// 기절한 얼굴(✕✕): 그림 위 얼굴 자리에 덮는다. [오른쪽으로 얼마나, 아래에서 얼마나 높이] (그림 높이 대비)
var FACE = { snowman: [0.1, 0.74], reindeer: [0.14, 0.70], penguin: [0.1, 0.66], gingerbread: [0.04, 0.76], polarbear: [0.12, 0.70], elf: [0.1, 0.66], bunny: [0.1, 0.60], fox: [0.14, 0.66] };
function drawDizzyFace(g, c, h) {
  var f = FACE[c.kind] || [0.1, 0.7];
  g.save(); g.strokeStyle = '#2b1a12'; g.lineCap = 'round';
  var fx = f[0] * h, fy = -h * f[1], s = h * 0.035;
  g.lineWidth = Math.max(3, h * 0.022);
  [fx - s * 1.4, fx + s * 1.4].forEach(function (ex) {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, fy, s * 1.15, 0, 7); g.fill();
    g.beginPath(); g.moveTo(ex - s * 0.7, fy - s * 0.7); g.lineTo(ex + s * 0.7, fy + s * 0.7); g.moveTo(ex + s * 0.7, fy - s * 0.7); g.lineTo(ex - s * 0.7, fy + s * 0.7); g.stroke();
  });
  g.restore();
}
function drawSnowWorld(g) { snowmen.forEach(function (s) { drawSnowman(g, s, s.x, GROUND + 4, false); }); }
function drawSnowFx(g) {
  balls.forEach(function (b) {
    var p = b.t / b.dur, tx = b.to.x, ty = b.to.y - b.to.depth - CHAR_H * 0.55;
    drawBall(g, b.x0 + (tx - b.x0) * p, b.y0 + (ty - b.y0) * p - Math.sin(p * Math.PI) * 160, 20);
  });
  g.fillStyle = '#fff';
  bits.forEach(function (b) { g.globalAlpha = Math.max(0, b.life / 0.6); g.beginPath(); g.arc(b.x, b.y, 6, 0, 7); g.fill(); });
  g.globalAlpha = 1;
}

/* --- 매 프레임 --- */
function updateSnow(dt) {
  chars.forEach(function (c) {
    if (c.throwCd > 0) c.throwCd -= dt;
    if (c.hitFlash > 0) c.hitFlash -= dt;
    if (c.ouchT > 0) c.ouchT -= dt;
    if (c.rollT) { c.rollT -= dt; c.moving = false; if (c.rollT <= 0) { c.rollT = 0; c.snowball = true; if (c.isMe && !c.ballHint) { c.ballHint = true; toast('친구를 누르면 던지고, ⛄를 누르면 쌓아요'); } } }
    if (c.stunT) { c.stunT -= dt; c.moving = false; if (c.stunT <= 0) { c.stunT = 0; c.immuneT = IMMUNE_T; if (c.isMe) toast('정신 차렸다! 10초 동안은 안 맞아요 🛡️'); } }
    else if (c.immuneT) { c.immuneT -= dt; if (c.immuneT <= 0) c.immuneT = 0; }
    // 한동안 안 맞으면 맞은 횟수가 줄어든다 (6초 뒤부터 3초마다 1)
    // 친구(원격)의 맞은 횟수는 받은 값만 쓴다. 여기서 줄이면 다시 받을 때 또 맞은 걸로 보여 계속 어지러워함
    if (c.hits && (DEMO || c.isMe)) { c.hitAgo = (c.hitAgo || 0) + dt; if (c.hitAgo > 6) { c.hits--; c.hitAgo = 3; } }
  });
  balls = balls.filter(function (b) { b.t += dt; if (b.t >= b.dur) { hitChar(b.to, b.from); return false; } return true; });
  bits = bits.filter(function (b) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 1200 * dt; return b.life > 0; });
  snowmen.forEach(function (s) { if (s.pop > 0) s.pop = Math.max(0, s.pop - dt); if (s.doneT != null) s.doneT += dt; });
}
// 가짜 친구들의 눈 놀이 (시험판). true면 이번 프레임은 눈 놀이로 처리됨
function friendSnowAI(f, dt) {
  var a = f.ai;
  if (!snowUnlocked(f) || f.holding || f.ladder) return false;
  if (f.stunT || f.rollT) { f.moving = false; return true; }
  if (f.snowball) {
    if (!a.plan) {
      var targets = chars.filter(function (o) { return o !== f && canBeHit(o) && Math.abs(o.x - f.x) < THROW_RANGE; });
      if (fightOn && targets.length && Math.random() < 0.45) a.plan = { kind: 'throw', who: targets[Math.floor(Math.random() * targets.length)] };
      else {
        var open = snowmen.filter(function (s) { return s.n < SM_TOTAL; }).sort(function (p, q) { return Math.abs(p.x - f.x) - Math.abs(q.x - f.x); })[0];
        a.plan = { kind: 'stack', x: open ? open.x + (Math.random() - .5) * 60 : f.x };
      }
      a.tries = 0;
    }
    if (a.plan.kind === 'throw') {
      var r = throwAt(f, a.plan.who);
      if (r === 'cd') return true;
      a.plan = r === 'ok' ? null : { kind: 'stack', x: f.x };
      if (r === 'ok') { a.wait = 0.5 + Math.random() * 2; a.rolled = false; }
      return true;
    }
    var d = a.plan.x - f.x;
    if (Math.abs(d) > 20) { f.x += Math.sign(d) * WALK * 0.7 * dt; f.face = Math.sign(d); f.moving = true; return true; }
    var res = stack(f);
    if (res !== 'ok') {
      if (++a.tries > 4) { f.snowball = false; a.plan = null; return false; }
      a.plan.x = Math.max(200, Math.min(WORLD_W - 200, f.x + (Math.random() < .5 ? -320 : 320)));
      return true;
    }
    a.plan = null; a.rolled = false; f.moving = false; a.wait = 0.4 + Math.random() * 1.5; return true;
  }
  // 쉬는 시간이 끝났을 때 절반쯤은 눈을 굴린다 (나머지는 원래처럼 돌아다니기)
  if (a.tx != null) a.rolled = false;
  if (a.tx == null && a.wait - dt < 0 && !a.rolled) { a.rolled = true; if (Math.random() < 0.55) { startRoll(f); return true; } }
  return false;
}
document.getElementById('snowOpen').onclick = function () {
  if (!me.santaDone) { me.santaDone = true; toast('❄️ 산타 편지 완료! 이제 눈 놀이를 할 수 있어요'); }
  friends.forEach(function (f) { f.santaDone = true; }); checkStar(); lastBtn = '';
};
document.getElementById('fightSw').onclick = function () {
  fightOn = !fightOn; this.textContent = fightOn ? '🧑‍🏫 눈싸움 켬' : '🧑‍🏫 눈싸움 끔'; this.classList.toggle('off', !fightOn);
  toast(fightOn ? '선생님이 눈싸움을 켰어요' : '선생님이 눈싸움을 잠시 껐어요 (눈사람 만들기는 돼요)');
};

/* ===== 처음 안내 ===== */
var introStep = 0;
function showIntro() { introStep = 0; renderIntro(); document.getElementById('m-intro').classList.remove('hidden'); }
function renderIntro() {
  document.querySelectorAll('#m-intro .step').forEach(function (s) { s.classList.toggle('hidden', Number(s.dataset.s) !== introStep); });
  document.querySelectorAll('#m-intro .dots i').forEach(function (d, i) { d.classList.toggle('on', i === introStep); });
  document.getElementById('introNext').textContent = introStep < 2 ? '다음' : '시작하기 🎄';
}
document.getElementById('introNext').onclick = function () {
  if (introStep < 2) { introStep++; renderIntro(); return; }
  document.getElementById('m-intro').classList.add('hidden');
  try { localStorage.setItem('santa-intro-seen', '1'); } catch (e) {}
};
document.getElementById('introAgain').onclick = showIntro;

/* ===== D-day ===== */
var OPEN_AT = new Date('2026-12-25T00:00:00+09:00').getTime(), TIME_OFF = 0;
function ddayText() {
  var today = innerWidth < 640 ? '🎁 오늘!' : '🎁 오늘 열려요!';
  if (OPEN) return today;
  var d = Math.ceil((OPEN_AT - Date.now() - TIME_OFF) / 864e5);
  return d > 0 ? '🎁 D-' + d : today;
}
document.getElementById('dday').onclick = function () {
  toast(OPEN ? '반짝이는 오너먼트를 눌러 편지를 열어 봐요 💌' : '12월 25일에 나에게 온 오너먼트가 반짝여요. 그때 눌러서 열어 봐요!');
};

/* ===== 25일: 편지 열기 (시험판은 가짜 편지) ===== */
var OPEN = false;
var SAMPLE_LETTERS = [
  '1학기 체육 시간에 내가 넘어졌을 때 제일 먼저 와 줘서 정말 고마웠어.\n너는 진짜 다정한 친구야. 메리 크리스마스! 🎄',
  '너랑 같은 모둠이라 과학 실험이 엄청 재밌었어.\n내년에도 같은 반 되면 좋겠다!',
  '항상 먼저 인사해 줘서 고마워. 너 덕분에 아침마다 기분이 좋아.\n새해에도 건강해!',
  '수학 모를 때 친절하게 알려 줘서 고마워.\n너는 우리 반 최고 선생님이야 ㅋㅋ',
  '네가 웃으면 우리 반이 다 밝아져.\n겨울방학 잘 보내고 맛있는 거 많이 먹어!'
];
function setOpen(on) {
  OPEN = on;
  document.getElementById('openMode').textContent = on ? '✏️ 쓰는 기간으로' : '🎁 25일 미리보기';
  ornaments.forEach(function (o) { o.forMe = false; o.read = false; o.santa = false; });
  if (on) {
    me.holding = null;
    var pool = ornaments.filter(function (o) { return !o.mine; }).sort(function () { return Math.random() - .5; }).slice(0, 5);
    pool.forEach(function (o, i) {
      o.forMe = true; o.letter = SAMPLE_LETTERS[i % SAMPLE_LETTERS.length]; o.santa = i === 0;
      var f = friends[(i * 3 + 1) % friends.length]; // 시험판용 보낸 친구
      o.fromNo = [3, 8, 11, 14, 17][i]; o.fromNick = f.nick; o.fromKind = f.kind;
    });
    toast('🎁 메리 크리스마스! 반짝이는 오너먼트를 눌러 봐요');
  }
  document.getElementById('dday').textContent = ddayText(); lastBtn = '';
}
document.getElementById('openMode').onclick = function () { setOpen(!OPEN); };
function openLetter(o, sx, sy) {
  var m = document.getElementById('m-letter'), fly = document.getElementById('flyOrn'), L = document.getElementById('letter');
  var g = fly.getContext('2d'); g.clearRect(0, 0, 240, 240); drawOrn(g, o.type, 120, 132, 4.2, 0);
  L.classList.add('hidden'); fly.classList.remove('pop'); fly.style.opacity = 1;
  fly.style.transition = 'none'; fly.style.transform = 'translate(' + (sx - 60) + 'px,' + (sy - 60) + 'px) scale(.6)';
  m.classList.remove('hidden');
  requestAnimationFrame(function () { requestAnimationFrame(function () {
    fly.style.transition = ''; fly.style.transform = 'translate(' + (innerWidth / 2 - 60) + 'px,' + (innerHeight / 2 - 60) + 'px) scale(1.8)';
  }); });
  setTimeout(function () { fly.classList.add('pop'); }, 750);
  setTimeout(function () {
    L.className = 'letter' + (o.santa ? ' santa' : '');
    document.getElementById('lTag').textContent = me.no + '번 ' + me.nick + '에게';
    var peek = document.getElementById('lPeek');
    peek.onerror = function () { peek.style.visibility = 'hidden'; }; peek.style.visibility = '';
    peek.src = BASE + 'peek_' + (o.santa ? 'santa' : (o.fromKind || 'snowman')) + EXT;
    document.getElementById('lTree').src = BASE + 'tree' + EXT;
    document.getElementById('lText').textContent = o.letter;
    // 배정된 산타의 편지만 이름을 숨기고, 나머지는 번호·닉네임을 보여 준다
    document.getElementById('lSign').textContent = o.santa ? '너의 산타가' : o.fromNo + '번 ' + withJosa(o.fromNick);
    o.read = true; if (o.key) store.set('santa-read-' + o.key, '1');
  }, 1150);
}
// '눈사람' → '눈사람이', '루돌프' → '루돌프가' (마지막 글자 받침에 따라)
function withJosa(w) {
  var c = w.charCodeAt(w.length - 1);
  var has = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0;
  return w + (has ? '이' : '가');
}
document.getElementById('lClose').onclick = function () { document.getElementById('m-letter').classList.add('hidden'); };

/* ===== 사진 (지금 보이는 화면만) ===== */
document.getElementById('camBtn').onclick = function () {
  if (me.teacher) { document.getElementById('m-photomode').classList.remove('hidden'); return; } // 자유 / 자동 배치 고르기
  var f = document.getElementById('flash'); f.style.transition = 'none'; f.style.opacity = 1;
  requestAnimationFrame(function () { f.style.transition = 'opacity .5s'; f.style.opacity = 0; });
  try {
    var c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    var x = c.getContext('2d'); x.drawImage(cv, 0, 0);
    var bh = Math.round(c.height * 0.11), gr = x.createLinearGradient(0, c.height - bh * 1.6, 0, c.height);
    gr.addColorStop(0, 'rgba(15,31,61,0)'); gr.addColorStop(1, 'rgba(15,31,61,.85)');
    x.fillStyle = gr; x.fillRect(0, c.height - bh * 1.6, c.width, bh * 1.6);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = Math.round(Math.min(bh * 0.42, c.width * 0.055)) + 'px Jua, sans-serif';
    x.fillText('🎄 2026 크리스마스 · ' + (P ? P.classId + '반 ' : '') + '트리', c.width / 2, c.height - bh * 0.42);
    document.getElementById('photoImg').src = c.toDataURL('image/png');
    setTimeout(function () { document.getElementById('m-photo').classList.remove('hidden'); }, 250);
  } catch (e) { toast('PC에서 파일로 열면 사진이 안 찍혀요. 링크로 열어 주세요.'); }
};
/* ===== 단체 사진: 산타 선생님이 누르면 모두 화면에 3·2·1 → 트리 앞에 반 전체가 줄 서서 찰칵 ===== */
var photoBusy = false;
document.getElementById('m-photomode').addEventListener('click', function (e) {
  var b = e.target.closest('[data-pm]'); if (!b) return;
  this.classList.add('hidden'); startGroupPhoto(true, b.dataset.pm);
});
// mode: 'free' = 있는 그대로, 'auto' = 반 전체가 트리 앞에 줄 서기
function startGroupPhoto(mine, mode) {
  if (photoBusy || !GAME_ON) return; photoBusy = true;
  if (mine && !DEMO) pushEv({ id: Math.random().toString(36).slice(2, 10), k: mode === 'auto' ? 'pa' : 'ph', to: 0 });
  toast(mode === 'auto' ? '📸 단체 사진! 모두 트리 앞에 줄 서요' : '📸 산타 선생님이 단체 사진을 찍어요! 그대로 멈춰요');
  var cd = document.getElementById('photoCount'), n = 3;
  cd.textContent = n; cd.classList.remove('hidden');
  var iv = setInterval(function () {
    if (--n > 0) { cd.textContent = n; return; }
    clearInterval(iv); cd.classList.add('hidden'); photoBusy = false;
    snapGroup(mode);
  }, 1000);
}
function snapGroup(mode) {
  var f = document.getElementById('flash'); f.style.transition = 'none'; f.style.opacity = 1;
  requestAnimationFrame(function () { f.style.transition = 'opacity .6s'; f.style.opacity = 0; });
  // 트리 꼭대기부터 바닥까지 광장 전체. 캐릭터만 조금 크게(겹쳐도 괜찮음).
  var top = TREE_TOP - 280, bottom = GROUND + 430, hW = bottom - top, wW = hW * 4 / 3;
  var c = document.createElement('canvas'); c.width = 2400; c.height = 1800;
  var x = c.getContext('2d');
  var restore = mode === 'auto' ? lineUp(wW) : null; // 자동 배치: 잠깐 줄 세워 찍고 다시 제자리로
  PHOTO_MODE = true;
  try { draw(x, { x: TREE_X - wW / 2, y: top, s: c.height / hW, W: c.width, H: c.height, photo: true }); }
  finally { PHOTO_MODE = false; if (restore) restore(); }
  x.setTransform(1, 0, 0, 1, 0, 0);
  var bh = 200, gr = x.createLinearGradient(0, c.height - bh * 1.5, 0, c.height);
  gr.addColorStop(0, 'rgba(15,31,61,0)'); gr.addColorStop(1, 'rgba(15,31,61,.88)');
  x.fillStyle = gr; x.fillRect(0, c.height - bh * 1.5, c.width, bh * 1.5);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '90px Jua, sans-serif';
  x.fillText('🎄 2026 크리스마스 · ' + (P ? P.classId + '반' : '우리 반') + ' 단체 사진', c.width / 2, c.height - 80);
  try {
    document.getElementById('photoImg').src = c.toDataURL('image/png');
    setTimeout(function () { document.getElementById('m-photo').classList.remove('hidden'); }, 300);
  } catch (e) { toast('PC에서 파일로 열면 사진이 안 찍혀요. 링크로 열어 주세요.'); }
}
// 자동 배치: 반 전체(접속 안 한 친구도) + 산타 선생님이 트리 앞에 줄 선다. 앞뒤 줄은 반 칸씩 엇갈림.
function lineUp(wW) {
  var people = chars.filter(function (c) { return c.kind && (c.isMe || c.kind !== 'santa' || c.online); });
  var santa = people.filter(function (c) { return c.kind === 'santa'; })[0];
  var kids = people.filter(function (c) { return c !== santa; }).sort(function (a, b) { return a.no - b.no; });
  var KEYS = ['x', 'y', 'depth', 'face', 'holding', 'snowball', 'stunT', 'immuneT', 'rollT', 'ladder', 'moving', 'pose', 'poseT', 'hits', 'online', 't'];
  var saved = people.map(function (c) { var o = {}; KEYS.forEach(function (k) { o[k] = c[k]; }); return o; });
  var savedBalls = balls, savedBits = bits; balls = []; bits = [];
  var N = kids.length, rows = N <= 8 ? 1 : N <= 18 ? 2 : N <= 30 ? 3 : 4, perRow = Math.max(1, Math.ceil(N / rows));
  var minX, maxX;
  function place(c, px, foot, sc) {
    c.depth = 900 * (1 - sc); c.y = foot + c.depth; c.x = px; c.face = px < TREE_X - 5 ? 1 : px > TREE_X + 5 ? -1 : 1;
    c.holding = null; c.snowball = false; c.stunT = 0; c.immuneT = 0; c.rollT = 0; c.ladder = null; c.moving = false; c.pose = null; c.hits = 0; c.online = true;
    c.t = (c.no || 0) * 0.37;
    var half = CHAR_H * sc * PHOTO_CHAR * 0.4; minX = Math.min(minX, px - half); maxX = Math.max(maxX, px + half);
  }
  function layout(k) {
    minX = TREE_X; maxX = TREE_X; var prevPar = null;
    for (var r = 0; r < rows; r++) {
      var row = kids.slice(r * perRow, (r + 1) * perRow), front = r === rows - 1;
      var sc = k * (0.85 + r * (rows > 1 ? 0.4 / (rows - 1) : 0.3)), foot = GROUND + 100 - (rows - 1 - r) * 230; // 뒷줄일수록 위·작게
      if (front && santa) row.splice(Math.floor(row.length / 2), 0, santa); // 산타 선생님은 앞줄 가운데
      var par = row.length % 2, want = prevPar === null ? par : 1 - prevPar; prevPar = want;
      var gap = CHAR_H * sc * PHOTO_CHAR * 0.78, x0 = TREE_X - gap * (row.length - 1) / 2 + (par === want ? 0 : gap * 0.5);
      row.forEach(function (c, i) { place(c, x0 + i * gap, foot, c === santa ? sc * 1.15 : sc); });
    }
    if (santa && !rows) place(santa, TREE_X, GROUND, 1.15);
  }
  var k = 1;
  for (var it = 0; it < 4; it++) { layout(k); var span = 2 * Math.max(TREE_X - minX, maxX - TREE_X) + 100; if (span <= wW) break; k *= wW / span; }
  return function () {
    people.forEach(function (p, i) { KEYS.forEach(function (key) { p[key] = saved[i][key]; }); });
    balls = savedBalls; bits = savedBits;
  };
}
document.getElementById('photoClose').onclick = function () { document.getElementById('m-photo').classList.add('hidden'); };

// 꺼진 별: 별 그림을 회색빛으로 어둡게 바꿔 둔다 (모두 산타 편지를 쓰면 원래 금색으로 켜짐)
var STAR_DIM = null;
function makeStarDim() {
  if (!IMG.star) return;
  try {
    var c = document.createElement('canvas'); c.width = IMG.star.naturalWidth; c.height = IMG.star.naturalHeight;
    var x = c.getContext('2d'); x.drawImage(IMG.star, 0, 0);
    var d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    for (var i = 0; i < p.length; i += 4) { var l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) * 0.62 + 30; p[i] = l * 0.95; p[i + 1] = l; p[i + 2] = l * 1.12; }
    x.putImageData(d, 0, 0); STAR_DIM = c;
  } catch (e) { STAR_DIM = null; }
}
var BGF = null; // 위쪽 하늘을 투명하게 흐린 배경 (하늘 그라데이션과 이어지게)
function fadeBg() {
  if (!IMG.bg) return;
  var c = document.createElement('canvas'); c.width = IMG.bg.naturalWidth; c.height = IMG.bg.naturalHeight;
  var x = c.getContext('2d'); x.drawImage(IMG.bg, 0, 0);
  x.globalCompositeOperation = 'destination-in';
  var gr = x.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.42, 'rgba(0,0,0,0)'); gr.addColorStop(0.6, 'rgba(0,0,0,1)');
  x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
  BGF = c;
}

/* =====================================================================
 * 실시간 광장 (파이어베이스): 친구 위치·눈 던지기를 거의 바로 주고받는다.
 * - 선생님이 자기 파이어베이스 설정을 넣었을 때만 쓴다. (넣지 않으면 시트 방식)
 * - 연결이 안 되면(설정 없음·사람이 많아 꽉 참·학교망에서 막힘) 아무것도 안 하고,
 *   지금까지처럼 시트 방식(sync)만으로 돌아간다. 모두 시트 방식에도 계속 위치를 보내므로
 *   파이어베이스를 못 쓰는 친구와도 서로 보인다.
 * - 파이어베이스에는 번호·위치·던지기만 오가고, 나가면 지워진다. (편지·닉네임은 시트에만)
 * ===================================================================== */
var RT_DEFAULT = null; // 공용 서버는 쓰지 않는다. 선생님이 자기 파이어베이스 설정을 넣었을 때만 실시간, 아니면 시트 방식
var RT = (function () {
  var FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var conn = null, key = '', myNo = null, ok = false, h = null, lastStr = '', lastT = 0, myEv = [];

  function script(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  // 파이어베이스 연결
  function fbConnect(cfg, path, onChange, onConn) {
    var ref = null, closed = false, fails = 0;
    var ready = (window.firebase && firebase.database ? Promise.resolve() : script(FB + 'firebase-app-compat.js').then(function () { return script(FB + 'firebase-database-compat.js'); }))
      .then(function () {
        if (closed) return;
        var name = 'santa-' + cfg.databaseURL;
        var app = firebase.apps.filter(function (a) { return a.name === name; })[0] || firebase.initializeApp(cfg, name);
        var db = app.database();
        ref = db.ref('r/' + path);
        db.ref('.info/connected').on('value', function (s) { if (!closed && fails < 3) onConn(!!s.val()); });
        ref.on('child_added', function (s) { onChange(s.key, s.val()); });
        ref.on('child_changed', function (s) { onChange(s.key, s.val()); });
        ref.on('child_removed', function (s) { onChange(s.key, null); });
      }).catch(function () { onConn(false); });
    return {
      set: function (k, v) { if (ref) ref.child(k).set(v).then(function () { fails = 0; }, function () { if (++fails >= 3) onConn(false); }); },
      dropOnLeave: function (k) { if (ref) ref.child(k).onDisconnect().remove(); },
      close: function (mine) { closed = true; if (ref) { ref.off(); mine.forEach(function (k) { ref.child(k).remove().catch(function () {}); }); } }
    };
  }
  // PC 미리보기: 같은 PC의 탭끼리 BroadcastChannel 로 흉내 낸다
  function mockConnect(cfg, path, onChange, onConn) {
    var ch = new BroadcastChannel('santa-rt-' + path), mine = {};
    ch.onmessage = function (m) {
      var d = m.data;
      if (d.hello) { Object.keys(mine).forEach(function (k) { ch.postMessage({ k: k, v: mine[k] }); }); return; }
      onChange(d.k, d.v);
    };
    setTimeout(function () { onConn(true); ch.postMessage({ hello: 1 }); }, 50);
    return {
      set: function (k, v) { mine[k] = v; ch.postMessage({ k: k, v: v }); },
      dropOnLeave: function () {},
      close: function (ks) { ks.forEach(function (k) { ch.postMessage({ k: k, v: null }); }); ch.close(); }
    };
  }

  function got(k, v) {
    if (!h) return;
    var no = Number(k.slice(1));
    if (!isFinite(no) || no === myNo) return;
    if (v == null) { if (k[0] === 'p') h.gone(no); return; }
    var o; try { o = JSON.parse(v); } catch (e) { return; }
    var age = Date.now() + TIME_OFF - (o.t || 0);
    if (k[0] === 'p' && o.s && age < 30000) h.pos(no, o.s, Math.max(0, Math.min(age, 1500)));
    else if (k[0] === 'e' && o.l) h.ev(no, o.l.filter(function (e) { return Date.now() + TIME_OFF - e.t < 9000; }));
  }

  function start(live, no, handlers) {
    h = handlers;
    var cfg = null;
    try { cfg = live && live.cfg ? JSON.parse(live.cfg) : RT_DEFAULT; } catch (e) { cfg = null; }
    var q = location.search, useMock = !!window.MOCK && !/[?&]rt=(0|fb)/.test(q); // 미리보기: 기본은 흉내, rt=fb 진짜 파이어베이스, rt=0 끔
    if (useMock) cfg = { databaseURL: 'mock' };
    if (window.MOCK && /[?&]rt=0/.test(q)) cfg = null;
    if (!live || !live.room || !cfg || !cfg.databaseURL) { stop(); return; }
    var k = cfg.databaseURL + '|' + live.room + '|' + no;
    if (k === key) return;
    stop(); key = k; myNo = no; lastStr = ''; myEv = [];
    conn = (useMock ? mockConnect : fbConnect)(cfg, live.room, got, function (c) {
      ok = c;
      if (c && conn) { conn.dropOnLeave('p' + myNo); conn.dropOnLeave('e' + myNo); }
    });
  }
  function stop() {
    if (conn) conn.close(['p' + myNo, 'e' + myNo]);
    conn = null; key = ''; ok = false;
  }
  // 내 위치: 움직이면 0.2초마다, 가만히 있으면 바뀔 때·5초마다만 (무료 한도를 아끼려고)
  function sendPos(s) {
    if (!ok || !conn) return;
    var str = JSON.stringify(s), now = Date.now();
    if (now - lastT < (s.m ? 200 : 120)) return;
    if (str === lastStr && now - lastT < 5000) return;
    lastStr = str; lastT = now;
    conn.set('p' + myNo, JSON.stringify({ s: s, t: now + TIME_OFF }));
  }
  function sendEv(e) {
    if (!ok || !conn) return;
    var t = Date.now() + TIME_OFF;
    myEv = myEv.filter(function (x) { return t - x.t < 9000; }).concat([{ id: e.id, k: e.k, to: e.to, t: t }]).slice(-10);
    conn.set('e' + myNo, JSON.stringify({ l: myEv }));
  }
  return { start: start, stop: stop, sendPos: sendPos, sendEv: sendEv, isOk: function () { return ok; } };
})();

/* =====================================================================
 * 시작: 입장 → (닉네임·캐릭터) → 광장 / 선생님 화면
 * ===================================================================== */
var S = { code: '', pw: '', words: null, taken: [], nick: '', kind: '', hasNick: false, admin: null, cls: '', classPw: '', pickNo: 0, pickSet: false, teacher: false };
var P = null;                    // 광장 데이터 (서버 plaza)
var GAME_ON = false, LOOP_ON = false, needPlaza = false, plazaVer = '', plazaBusy = false, lastPlaza = 0;
var pendingEv = [], pendingStacks = [], pendingDeco = null, seenEv = {};
var SYNC_MS = 1500, lastRtt = 800, syncFails = 0, holdNoticeShown = false;

function show(id) {
  GAME_ON = false; RT.stop();
  document.body.classList.add('scr-mode'); document.body.classList.remove('game-mode'); document.documentElement.classList.remove('game-mode');
  ['v-loading', 'v-login', 'v-pick', 'v-nick', 'v-tlogin', 'v-teacher'].forEach(function (v) { $(v).classList.toggle('hidden', v !== id); });
  window.scrollTo(0, 0);
}
function busy(btn, on) { if (btn) btn.disabled = on; }

/* --- 입장 화면 눈 --- */
(function screenSnow() {
  var c = $('snow'), x = c.getContext('2d'), flakes = [];
  function size() { c.width = innerWidth; c.height = innerHeight; }
  size(); addEventListener('resize', size);
  for (var i = 0; i < 70; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, s: .3 + Math.random() * .8, w: Math.random() * 6 });
  (function tick() {
    if (!GAME_ON) {
      x.clearRect(0, 0, c.width, c.height); x.fillStyle = 'rgba(255,255,255,.8)';
      flakes.forEach(function (f) {
        f.y += f.s / c.height * 1.6; f.w += .01; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
        x.beginPath(); x.arc(f.x * c.width + Math.sin(f.w) * 12, f.y * c.height, f.r, 0, 7); x.fill();
      });
    }
    requestAnimationFrame(tick);
  })();
})();

/* --- 학생: 입장 (반 암호 → 번호 → 비밀번호 4자리) --- */
$('classPwInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('loginBtn').click(); });
$('loginBtn').onclick = function () {
  var pw = $('classPwInput').value.replace(/\s+/g, ''), btn = this;
  if (!pw) return toast('칠판에 적힌 반 암호를 넣어 주세요.');
  busy(btn, true);
  api('classEnter', { classPw: pw }).then(function (r) { S.classPw = pw; showPick(r); })
    .catch(function (e) { toast(errMsg(e)); }).then(function () { busy(btn, false); });
};
function showPick(r) {
  $('pickWho').textContent = r.classId + '반 친구, 반가워요! 내 번호를 눌러요.';
  $('noGrid').innerHTML = r.nos.map(function (n) {
    return '<button data-no="' + n.no + '" data-set="' + (n.set ? 1 : 0) + '" class="' + (n.set ? 'set' : '') + '">' + n.no + (n.set ? '<small>🔒</small>' : '<small>&nbsp;</small>') + '</button>';
  }).join('');
  $('pickPart').classList.remove('hidden'); $('pinPart').classList.add('hidden'); $('pickTitle').textContent = '내 번호를 눌러 줘!';
  show('v-pick');
}
$('noGrid').onclick = function (e) {
  var b = e.target.closest('[data-no]'); if (!b) return;
  S.pickNo = Number(b.dataset.no); S.pickSet = b.dataset.set === '1';
  $('pinWho').textContent = S.pickNo + '번';
  $('pickTitle').textContent = S.pickSet ? '비밀번호를 넣어 줘!' : '비밀번호를 정해 줘!';
  $('pinHelp').innerHTML = S.pickSet ? '처음에 정한 <b>숫자 4자리</b>를 넣어요.' : '처음이에요! <b>나만 아는 숫자 4자리</b>를 정해요.<br>휴대폰·통장 비밀번호는 쓰지 마세요. 잊으면 선생님께 말해요.';
  $('pin2Box').classList.toggle('hidden', S.pickSet);
  $('pinInput').value = ''; $('pin2Input').value = '';
  $('pickPart').classList.add('hidden'); $('pinPart').classList.remove('hidden');
  setTimeout(function () { $('pinInput').focus(); }, 50);
};
['pinInput', 'pin2Input'].forEach(function (id) {
  $(id).addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 4); });
  $(id).addEventListener('keydown', function (e) { if (e.key === 'Enter') $('pinBtn').click(); });
});
$('pinBack').onclick = function () { $('pickPart').classList.remove('hidden'); $('pinPart').classList.add('hidden'); $('pickTitle').textContent = '내 번호를 눌러 줘!'; };
$('pickBack').onclick = function () { show('v-login'); };
$('pinBtn').onclick = function () {
  var pin = $('pinInput').value, btn = this;
  if (pin.length !== 4) return toast('숫자 4자리를 넣어 주세요.');
  if (!S.pickSet && $('pin2Input').value !== pin) return toast('두 번 넣은 숫자가 달라요. 다시 넣어 주세요.');
  (S.pickSet ? Promise.resolve(true) : ask(S.pickNo + '번이 맞나요?\n내 번호가 아니면 친구가 못 들어와요.')).then(function (ok) { if (!ok) return;
  busy(btn, true);
  api('pinLogin', { classPw: S.classPw, no: S.pickNo, pin: pin }).then(function (r) {
    S.code = r.code; store.set('santa-code', r.code);
    if (r.first) toast('비밀번호를 정했어요! 이 기기는 다음부터 바로 들어와요 🔑');
    return api('login', { code: r.code }).then(afterLogin);
  }).catch(function (e) {
    var m = errMsg(e); toast(m);
    if (/비밀번호가 맞지/.test(m)) { $('pinInput').value = ''; $('pinInput').focus(); }
  }).then(function () { busy(btn, false); });
  });
};
$('toTeacher').onclick = function () { openTLogin(); };
$('toStudent').onclick = function () { show('v-login'); };
function afterLogin(r) {
  if (r.ready) return enterPlaza();
  S.words = r.words; S.taken = r.taken || []; S.hasNick = !!r.nick; S.nick = r.nick; S.kind = r.kind || KINDS[r.no % KINDS.length];
  $('nickWho').textContent = r.classId + '반 ' + r.no + '번 친구, 반가워요!' + (S.hasNick ? ' (' + r.nick + ')' : '');
  $('nickPart').classList.toggle('hidden', S.hasNick);
  $('nickTitle').textContent = S.hasNick ? '광장 캐릭터를 골라 줘!' : '너의 닉네임을 골라 줘!';
  if (!S.hasNick) reroll();
  renderKinds('kindPick', S.kind, function (k) { S.kind = k; });
  show('v-nick');
}
function reroll() {
  var w = S.words, tries = 0, nick;
  do { nick = w.adj[Math.floor(Math.random() * w.adj.length)] + ' ' + w.noun[Math.floor(Math.random() * w.noun.length)]; tries++; }
  while ((S.taken.indexOf(nick) >= 0 || nick === S.nick) && tries < 200);
  S.nick = nick; $('nickText').textContent = nick;
}
$('rerollBtn').onclick = function () { var b = this; b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin'); reroll(); };
function renderKinds(boxId, sel, onPick) {
  var box = $(boxId);
  box.innerHTML = KINDS.map(function (k) { return '<button data-k="' + k + '" class="' + (k === sel ? 'sel' : '') + '"><img src="' + BASE + k + '_1' + EXT + '" alt=""></button>'; }).join('');
  box.onclick = function (e) {
    var b = e.target.closest('[data-k]'); if (!b) return;
    Array.prototype.forEach.call(box.children, function (x) { x.classList.toggle('sel', x === b); });
    onPick(b.dataset.k);
  };
}
$('claimBtn').onclick = function () {
  var btn = this; busy(btn, true);
  api('claimNickname', { code: S.code, nick: S.hasNick ? '' : S.nick, kind: S.kind }).then(function (r) {
    toast('“' + r.nick + '” 로 광장에 들어가요! 🎉'); enterPlaza();
  }).catch(function (e) {
    var m = errMsg(e); toast(m);
    if (m.indexOf('이미 다른 친구') >= 0) { S.taken.push(S.nick); reroll(); }
  }).then(function () { busy(btn, false); });
};

/* --- 그림 한 번만 불러오기 --- */
var imgReady = null;
function ensureImages() {
  if (imgReady) return imgReady;
  imgReady = new Promise(function (res) {
    loadAll(function () {
      fadeBg(); makeStarDim();
      if (IMG.tree) { TREE_H = 2800; TREE_BR = 0.93; } else { IMG.tree = IMG.tree0; TREE_H = 2050; TREE_BR = 0.86; }
      TREE_W = IMG.tree ? TREE_H * IMG.tree.naturalWidth / IMG.tree.naturalHeight : TREE_H * 0.6;
      TREE_TOP = GROUND - TREE_H + 20;
      res();
    });
  });
  return imgReady;
}

/* --- 광장 들어가기 --- */
function enterPlaza() {
  show('v-loading'); $('loadMsg').textContent = '광장으로 가는 중…';
  Promise.all([ensureImages(), plazaCall()]).then(function (r) {
    applyPlaza(r[1], true); startGame(); setTimeout(syncTick, 300);
  }).catch(function (e) {
    toast(errMsg(e));
    if (S.teacher) { S.teacher = false; show('v-teacher'); return; }
    store.set('santa-code', ''); show('v-login');
  });
}
function plazaCall() { return S.teacher ? api('adminPlaza', { pw: S.pw, classId: S.cls }) : api('plaza', { code: S.code }); }
function startGame() {
  document.body.classList.remove('scr-mode'); document.body.classList.add('game-mode'); document.documentElement.classList.add('game-mode');
  GAME_ON = true; resize();
  // 키보드 안내: 처음 10초만 펼쳐 두고 접는다 (⌨️ 화살표를 누르면 언제든 다시 열림)
  var hp = $('help'); if (hp && !hp.dataset.on) { hp.dataset.on = '1'; $('helpTg').onclick = function () { clearTimeout(hp.tm); hp.classList.toggle('fold'); this.blur(); }; } if (hp) { hp.classList.remove('fold'); clearTimeout(hp.tm); hp.tm = setTimeout(function () { hp.classList.add('fold'); }, 10000); }
  $('openMode').classList.toggle('hidden', !DEMO); $('snowOpen').classList.toggle('hidden', !DEMO); $('fightSw').classList.toggle('hidden', !DEMO);
  cam.x = me.x - cv.width / cam.s / 2; cam.y = GROUND - cv.height / cam.s * 0.82;
  $('dday').textContent = ddayText(); lastBtn = '';
  if (store.get('santa-intro-seen') !== '1' && !S.teacher) showIntro();
  if (!LOOP_ON) { LOOP_ON = true; requestAnimationFrame(loop); }
}
function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function applyPlaza(p, first) {
  P = p; lastPlaza = Date.now();
  TIME_OFF = new Date(p.now).getTime() - Date.now(); OPEN_AT = new Date(p.openAt).getTime();
  if (!DEMO) startRt(p);
  me.no = p.me.no; me.nick = p.me.nick; me.kind = p.me.kind; me.santaDone = p.me.santaDone; me.teacher = !!p.teacher;
  setRoster(p.students);
  fightOn = p.fight;
  var keep = ornaments.filter(function (o) { return o.mine && !o.key; }); // 거는 중인 내 오너먼트
  ornaments = p.ornaments.map(function (o) {
    return { key: o.key, x: o.x, y: o.y, type: o.orn, mine: o.mine, forMe: !!o.forMe, swing: (hash(o.key) % 600) / 100, read: store.get('santa-read-' + o.key) === '1' };
  }).concat(keep);
  if (first && !me.holding) { var u = p.myLetters.filter(function (l) { return !l.hung; })[0]; if (u) { me.holding = u.orn; me.holdingTo = u.to; } }
  var wasOpen = OPEN; OPEN = p.open;
  if (OPEN) { me.holding = null; if (!me.teacher) loadInbox(!wasOpen && !first); }
  var was = starOn; starOn = santaTotal() > 0 && santaCount() >= santaTotal();
  if (starOn && !was && !first) { starT = 0; toast('⭐ 모두 산타 편지를 썼어요! 우리 반 별이 켜졌어요'); }
  $('meTag').innerHTML = me.teacher ? '🎅 ' + esc(p.classId) + '반<span class="long"> · 산타 선생님</span> · ⚙️ 설정' : esc(p.classId) + '반 ' + me.no + '번<span class="long"> · ' + esc(me.nick) + '</span>';
  $('camBtn').title = me.teacher ? '단체 사진 찍기' : '사진 찍기';
  $('dday').textContent = ddayText();
  if (!holdNoticeShown && p.myLetters.some(function (l) { return l.status === '보류'; })) {
    holdNoticeShown = true; setTimeout(function () { toast('⚠️ 선생님이 편지 고치기를 부탁했어요. 우체통에서 확인해요'); }, 1500);
  }
  lastBtn = '';
}
function reloadPlaza() {
  if (plazaBusy || Date.now() - lastPlaza < 2500) return;
  plazaBusy = true; needPlaza = false;
  plazaCall().then(function (p) { applyPlaza(p, false); }).catch(function () {}).then(function () { plazaBusy = false; });
}
// 25일: 나에게 온 편지를 오너먼트에 붙인다. 트리에 안 걸린 편지는 트리 아래쪽 빈자리에 걸어 준다.
function loadInbox(announce) {
  api('inbox', { code: S.code }).then(function (r) {
    if (!r.open) return;
    r.letters.forEach(function (l, i) {
      var o = ornaments.filter(function (x) { return x.key && x.key === l.key; })[0];
      if (!o) {
        var k = l.key || ('u' + i);
        o = { key: k, type: l.orn, mine: false, swing: i, read: store.get('santa-read-' + k) === '1' };
        for (var t = 0; t < 400; t++) {
          var y = TREE_TOP + TREE_H * (0.55 + Math.random() * 0.3), hw = treeHalf(y) - 80, x = TREE_X + (Math.random() * 2 - 1) * hw;
          if (hw > 0 && spotFree(x, y)) { o.x = x; o.y = y; break; }
        }
        if (o.x == null) { o.x = TREE_X + (i % 5 - 2) * 120; o.y = GROUND - 300; }
        ornaments.push(o);
      }
      o.forMe = true; o.type = l.orn; o.letter = l.text; o.santa = l.isSanta; o.fromNo = l.fromNo; o.fromNick = l.fromNick || ''; o.fromKind = l.fromKind;
    });
    if (announce || !store.get('santa-open-toast')) { store.set('santa-open-toast', '1'); toast(r.letters.length ? '🎁 메리 크리스마스! 반짝이는 오너먼트 ' + r.letters.length + '개를 눌러 봐요' : '🎁 메리 크리스마스!'); }
    $('dday').textContent = ddayText();
  }).catch(function (e) { toast(errMsg(e)); });
}

/* --- 친구들과 주고받기 (2.5초마다) --- */
function friendByNo(no) { no = Number(no); for (var i = 0; i < friends.length; i++) if (friends[i].no === no) return friends[i]; return null; }
function myState() {
  return { x: Math.round(me.x), y: Math.round(me.y), d: Math.round(me.depth), f: me.face, l: me.ladder ? Math.round(me.ladder.top) : 0,
    h: me.holding || '', sb: me.snowball ? 1 : 0, r: me.rollT ? 1 : 0, st: me.stunT ? Math.round(me.stunT * 10) / 10 : 0,
    im: me.immuneT ? 1 : 0, hits: me.hits || 0, m: me.moving ? 1 : 0, p: me.pose || '' };
}
// 던지기·사진 같은 일: 시트 방식과 실시간 양쪽으로 보낸다(받는 쪽은 id 로 한 번만 처리)
function pushEv(e) { pendingEv.push(e); RT.sendEv(e); }
function syncMs() { return RT.isOk() ? 3000 : SYNC_MS; } // 실시간이 되면 시트 방식은 천천히(눈사람·명단 바뀜 확인용)
setInterval(function () { if (GAME_ON && !DEMO && RT.isOk()) RT.sendPos(myState()); }, 100);
setInterval(function () { var t = $('rtTag'); if (t) t.classList.toggle('hidden', !(GAME_ON && !DEMO && RT.isOk())); }, 1000); // ⚡ = 실시간(파이어베이스) 연결됨
function startRt(p) {
  RT.start(p.live, p.me.no, {
    pos: function (no, s, age) {
      var f = friendByNo(no); if (!f) { needPlaza = true; return; }
      applyRemote(f, s, age, 150); f.lastSeen = f.rtAt = Date.now();
    },
    ev: function (no, list) { handleEv(no, list); },
    gone: function (no) { var f = friendByNo(no); if (f) f.rtAt = 0; }
  });
}
function handleEv(no, list) {
  var from = friendByNo(no), now = Date.now();
  list.forEach(function (e) { var k = no + ':' + e.id; if (seenEv[k]) return; seenEv[k] = now; if (e.k === 't') remoteThrow(from, e.to); else if ((e.k === 'ph' || e.k === 'pa') && Number(no) === 0) startGroupPhoto(false, e.k === 'pa' ? 'auto' : 'free'); });
}
function syncTick() {
  if (DEMO || (!S.code && !S.teacher)) return;
  if (!GAME_ON || document.hidden) return setTimeout(syncTick, syncMs());
  if (!OPEN && Date.now() + TIME_OFF >= OPEN_AT) needPlaza = true;
  var args = S.teacher ? { tpw: S.pw, cls: S.cls, s: myState() } : { code: S.code, s: myState() };
  if (pendingEv.length) { args.ev = pendingEv; pendingEv = []; }
  if (pendingStacks.length) { args.st = pendingStacks; pendingStacks = []; }
  if (pendingDeco) { args.deco = pendingDeco; pendingDeco = null; }
  var t0 = Date.now();
  liveSync(args).then(function (r) { lastRtt = lastRtt * 0.7 + (Date.now() - t0) * 0.3; applySync(r); }).catch(function (e) {
    if (/다시 들어와/.test(errMsg(e))) needPlaza = true;
    if (++syncFails === 3) toast('연결이 불안정해요. 잠시 뒤 다시 이어져요');
  }).then(function () { setTimeout(syncTick, Math.max(400, syncMs() - (Date.now() - t0))); });
}
function applySync(r) {
  syncFails = 0;
  var now = Date.now(), seen = {};
  Object.keys(r.pos).forEach(function (no) {
    var f = friendByNo(no); if (!f) { needPlaza = true; return; }
    seen[no] = 1;
    if (f.rtAt && now - f.rtAt < 4000) return; // 실시간으로 더 새 자리를 받고 있음
    applyRemote(f, r.pos[no].s, r.pos[no].age); f.lastSeen = now;
  });
  friends.forEach(function (f) { if (!seen[f.no] && f.online && now - (f.lastSeen || 0) > 12000 && !(f.rtAt && now - f.rtAt < 12000)) f.online = false; });
  Object.keys(r.ev).forEach(function (no) { handleEv(no, r.ev[no]); });
  Object.keys(seenEv).forEach(function (k) { if (now - seenEv[k] > 60000) delete seenEv[k]; });
  applySnowmen(r.sm);
  (r.res || []).forEach(function (x) {
    if (!x.ok) { toast(x.msg); return; }
    if (x.done) { var s = snowmen.filter(function (q) { return q.id === x.id; })[0]; if (s) openDeco(s, x.makers); }
  });
  if (fightOn !== r.fight) { fightOn = r.fight; toast(fightOn ? '선생님이 눈싸움을 켰어요 ❄️' : '선생님이 눈싸움을 잠시 껐어요 (눈사람 만들기는 돼요)'); }
  if (plazaVer && r.v !== plazaVer) needPlaza = true;
  plazaVer = r.v;
  if (needPlaza) reloadPlaza();
}
function applyRemote(f, s, age, rtt) {
  if (!f.online) { f.x = s.x; f.y = s.y || GROUND; f.online = true; }
  // 늦게 도착한 만큼 앞을 내다본다: 걷던 친구는 그동안 걸어갔을 자리로 (최대 1.2초)
  var lead = s.m && !s.l && !s.st && !s.r ? (s.f || 1) * WALK * Math.min(1.2, ((age || 0) + (rtt == null ? lastRtt : rtt) / 2) / 1000) : 0;
  f.tx = Math.max(80, Math.min(WORLD_W - 80, s.x + lead)); f.ty = s.y || GROUND; f.depth = s.d || 0; f.netFace = s.f || 1;
  if (s.l) { if (!f.ladder) { f.ladder = { x: f.x, top: s.l, bottom: GROUND }; } f.ladder.top = s.l; }
  else if (f.ladder) { f.ladder = null; f.y = GROUND; }
  f.holding = s.h || null; f.snowball = !!s.sb; f.rollT = s.r ? (f.rollT || ROLL_T) : 0;
  f.stunT = s.st || 0; f.immuneT = s.im ? (f.immuneT || 1) : 0; if ((s.hits || 0) > (f.hits || 0) && !s.st) f.ouchT = OUCH_T; f.hits = s.hits || 0; f.netMoving = !!s.m;
  if (s.p && !f.pose) { f.pose = s.p; f.poseT = 0.5; }
}
function remoteUpdate(f, dt) { // 많이 뒤처지면(250 넘게) 빨리 따라잡는다 // 받은 자리까지 걸어가듯 부드럽게 따라간다
  if (!f.online || f.tx == null) return;
  var dx = f.tx - f.x;
  f.moving = false;
  if (Math.abs(dx) > 800) f.x = f.tx;
  else if (Math.abs(dx) > 4) { f.x += Math.sign(dx) * Math.min(Math.abs(dx), WALK * (Math.abs(dx) > 250 ? 3 : Math.abs(dx) > 40 ? 1.6 : 1.15) * dt); if (!f.ladder) f.face = Math.sign(dx); f.moving = true; }
  else f.face = f.netFace || f.face;
  if (f.ladder) {
    f.ladder.x = f.x;
    var dy = f.ty - f.y;
    if (Math.abs(dy) > 3) { f.y += Math.sign(dy) * Math.min(Math.abs(dy), CLIMB * 1.3 * dt); f.moving = true; }
  } else f.y = GROUND;
  if (f.stunT || f.rollT) f.moving = false;
}
function remoteThrow(from, toNo) {
  var t = Number(toNo) === me.no ? me : friendByNo(toNo);
  if (!from || !t || !from.online) return;
  from.face = t.x >= from.x ? 1 : -1; from.pose = 'throw'; from.poseT = 0.3;
  balls.push({ from: from, to: t, x0: from.x + from.face * 50, y0: from.y - from.depth - CHAR_H * 0.6, t: 0, dur: 0.35 + Math.abs(t.x - from.x) / 2600 });
}
function seededDeco(id) { // 꾸밈을 아직 안 고른 눈사람: 모두에게 같은 모습
  var h = hash(id), pickOf = function (a) { var v = a[h % a.length]; h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; return v; };
  return { hat: pickOf(DECO.hat), scarf: pickOf(DECO.scarf), arms: pickOf(DECO.arms), btn: pickOf(DECO.btn), hatColor: pickOf(['#d43a3a', '#2f8f57', '#3a7bd5', '#8e44ad']) };
}
function applySnowmen(list) {
  var old = {}; snowmen.forEach(function (s) { if (s.id) old[s.id] = s; });
  snowmen = (list || []).map(function (x) {
    var o = old[x.id] || {};
    var s = { id: x.id, x: x.x, n: x.n, makers: x.makers, by: x.by, picked: x.picked, pop: o.pop || 0, doneT: o.doneT };
    if (o.n != null && x.n > o.n) s.pop = 0.25;
    if (x.n >= SM_TOTAL) {
      s.deco = x.deco || o.deco || seededDeco(x.id);
      if (o.n != null && o.n < SM_TOTAL) { s.doneT = 0; if (x.by !== me.no && Math.abs(me.x - x.x) < 1400) toast('⛄ 눈사람 완성! 함께 만든 친구 ' + x.makers + '명'); }
    }
    return s;
  });
}

/* --- 캐릭터 바꾸기·나가기 --- */
$('meTag').onclick = function () {
  if (me.teacher) { ask('선생님 화면(설정)으로 돌아갈까요?').then(function (ok) { if (ok) $('logoutBtn').onclick(); }); return; } // 산타 → 선생님 화면
  if (DEMO) return;
  renderKinds('kindPick2', me.kind, function (k) {
    api('claimNickname', { code: S.code, kind: k }).then(function () { me.kind = k; needPlaza = true; $('m-kind').classList.add('hidden'); toast('캐릭터를 바꿨어요!'); })
      .catch(function (e) { toast(errMsg(e)); });
  });
  $('m-kind').classList.remove('hidden');
};
$('logoutBtn').onclick = function () {
  if (S.teacher) { S.teacher = false; GAME_ON = false; reloadAdmin(); show('v-teacher'); return; }
  store.set('santa-code', ''); location.reload();
};

/* =====================================================================
 * 선생님 화면
 * ===================================================================== */
var tStore = { get: function (k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }, set: function (k, v) { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch (e) {} } };
// 선생님 입장: 비밀번호가 아직 없으면(처음 설치) 여기서 직접 정한다
var T_FIRST = false;
function openTLogin() {
  show('v-tlogin');
  api('teacherStatus', {}).then(function (r) {
    T_FIRST = !!r.needPw;
    $('tPw2Box').classList.toggle('hidden', !T_FIRST);
    $('tLoginHelp').innerHTML = T_FIRST
      ? '<b style="font-size:20px">처음 오셨군요! 🎄</b><br>앞으로 쓸 <b>선생님 비밀번호</b>를 정해 주세요.<br><span class="muted">띄어쓰기 없이 4~20글자 · 시트 [설정] 탭에 저장돼요.</span>'
      : '선생님 비밀번호를 넣어 주세요.<br><span class="muted">잊었으면 시트 [설정] 탭에서 볼 수 있어요.</span>';
    $('tLoginBtn').textContent = T_FIRST ? '이 비밀번호로 시작하기' : '들어가기';
  }).catch(function () {});
}
$('pwInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') (T_FIRST ? $('pw2Input').focus() : $('tLoginBtn').click()); });
$('pw2Input').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('tLoginBtn').click(); });
$('tLoginBtn').onclick = function () {
  var pw = $('pwInput').value.trim(), btn = this; if (!pw) return;
  if (T_FIRST && pw !== $('pw2Input').value.trim()) { toast('두 번 넣은 비밀번호가 달라요.'); return; }
  busy(btn, true);
  (T_FIRST ? api('initAdmin', { newPw: pw }).then(function () { T_FIRST = false; toast('비밀번호를 정했어요. 이제 반을 만들어 볼까요?'); }) : Promise.resolve())
  .then(function () { return api('adminData', { pw: pw }); }).then(function (d) { S.pw = pw; tStore.set('santa-pw', pw); S.admin = d; renderTeacher(); show('v-teacher'); })
    .catch(function (e) { toast(errMsg(e)); }).then(function () { busy(btn, false); });
};
$('tLogout').onclick = function () { S.pw = ''; tStore.set('santa-pw', ''); $('pwInput').value = ''; openTLogin(); };
$('tRefresh').onclick = function () { reloadAdmin().then(function () { toast('새로 불러왔어요.'); }); };
function reloadAdmin() { return api('adminData', { pw: S.pw }).then(function (d) { S.admin = d; renderTeacher(); }).catch(function (e) { toast(errMsg(e)); }); }
function adminDo(action, args, msg) {
  args.pw = S.pw;
  if (msg) toast('저장하는 중…', 30000);
  return api(action, args).then(function (r) { return reloadAdmin().then(function () { if (msg) toast(msg, 4000); return r; }); }) // 다시 그린 뒤에 알림.catch(function (e) { toast(errMsg(e)); });
}
function fmtKST(iso) { return new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit' }); }
function toLocalInput(iso) { var d = new Date(iso); if (isNaN(d)) return ''; return new Date(d.getTime() + 9 * 36e5).toISOString().slice(0, 16); }
function studentUrl() { return (S.admin && S.admin.url) || location.href.split('?')[0]; }
var stuOpen = false; // 학생 목록 펼침 상태 (다시 그려도 유지)
document.addEventListener('toggle', function (e) { if (e.target.id === 'stuList') stuOpen = e.target.open; }, true);
function renderTeacher() {
  var d = S.admin;
  $('tUrl').textContent = studentUrl();
  $('openAtInput').value = toLocalInput(d.openAt);
  if (document.activeElement !== $('boardUrlInput')) $('boardUrlInput').value = d.boardUrl || '';
  $('liveState').textContent = d.liveProject ? '✅ 내 파이어베이스 사용 중 (' + d.liveProject + ')' : '지금은 기본 방식이에요. (친구 움직임 1~2초 늦음)';
  $('openState').textContent = d.open ? '🎁 지금 편지가 열려 있어요. 학생들은 더 이상 쓸 수 없어요.' : '✏️ 지금은 편지를 쓰는 기간이에요. (' + fmtKST(d.openAt) + '에 열림)';
  if (!S.cls || !d.classes.some(function (c) { return c.id === S.cls; })) S.cls = d.classes[0] ? d.classes[0].id : '';
  $('classTabs').innerHTML = d.classes.map(function (c) { return '<button data-cls="' + esc(c.id) + '" class="' + (c.id === S.cls ? 'sel' : '') + '">' + esc(c.id) + '반</button>'; }).join('');
  var c = d.classes.filter(function (x) { return x.id === S.cls; })[0];
  if (!c) { $('classPanel').innerHTML = '<p class="muted" style="margin:0">위에서 반을 먼저 만들어 주세요.</p>'; return; }
  renderClassPanel(c);
}
var letterFilter = 'all';
function renderClassPanel(c) {
  var st = c.students, assigned = st.some(function (s) { return s.santaFor; });
  var noNick = st.filter(function (s) { return !s.nick || !s.kind; }).map(function (s) { return s.no; });
  var notYet = st.filter(function (s) { return s.santaFor && !s.wroteSanta; }).map(function (s) { return s.no; });
  var noLetter = st.filter(function (s) { return !s.received; }).map(function (s) { return s.no; });
  var holds = c.letters.filter(function (l) { return l.status === '보류'; }).length;
  var edited = c.letters.filter(function (l) { return l.status === '수정됨'; }).length;
  var opts = st.map(function (s) { return '<option value="' + s.no + '">' + s.no + '번' + (s.santaFor ? ' (→' + s.santaFor + '번)' : '') + '</option>'; }).join('');
  var h = '<div class="t-grid" style="margin-bottom:12px">';
  h += '<div><h3 style="margin:4px 0 8px">📊 ' + esc(c.id) + '반 현황</h3>' +
    '<div>학생 <b>' + st.length + '</b>명 · 편지 <b>' + c.letters.length + '</b>통 · 보류 <b>' + holds + '</b> · 고쳐서 다시 낸 편지 <b>' + edited + '</b></div>' +
    '<div class="muted" style="margin-top:6px">닉네임·캐릭터 아직: ' + (noNick.length ? noNick.join(', ') + '번' : '없음 ✅') + '</div>' +
    '<div class="muted">산타 편지 아직: ' + (assigned ? (notYet.length ? notYet.join(', ') + '번' : '모두 씀 ✅ (별이 켜졌어요)') : '산타 배정 전') + '</div>' +
    '<div class="muted">한 통도 못 받은 학생: ' + (noLetter.length ? noLetter.join(', ') + '번' : '없음 ✅') + '</div>' +
    '<div class="t-tools"><button class="small ' + (c.fight ? 'fight-on' : 'gray') + '" id="fightBtn">❄️ 눈싸움 ' + (c.fight ? '켜짐 → 끄기' : '꺼짐 → 켜기') + '</button></div>' +
    '<p class="muted" style="margin:6px 0 0">눈싸움을 꺼도 눈사람 만들기는 돼요. 산타 편지를 다 쓴 학생만 눈 놀이를 할 수 있어요.</p></div>';
  h += '<div><h3 style="margin:4px 0 8px">🔑 반 암호</h3>' +
    '<div class="t-tools" style="margin:0 0 6px"><b class="jua" style="font-size:26px;color:#b45309">' + esc(c.pw) + '</b>' +
    '<button class="small green" id="boardBtn">📺 칠판에 띄우기</button><button class="small gray" id="pwBtn">암호 바꾸기</button></div>' +
    '<p class="muted" style="margin:0 0 12px">학생은 주소로 들어와 반 암호 → 내 번호 → 비밀번호 4자리(처음에 스스로 정함)를 넣어요. 쪽지는 필요 없어요.</p>' +
    '<div class="t-tools" style="margin:0 0 12px"><button class="small" id="santaGo">🎅 산타로 광장 들어가기</button></div>' +
    '<h3 style="margin:4px 0 8px">🎅 산타 배정</h3>' +
    '<div class="t-tools" style="margin:0 0 8px"><b class="jua">결번</b><input id="skipInput" placeholder="예: 3, 15 (없으면 비움)" value="' + esc((c.skip || []).join(', ')) + '" style="flex:1;min-width:140px;font-size:16px;padding:8px"></div>' +
    '<div class="row" style="flex-wrap:wrap"><button class="small" id="assignBtn">' + (assigned ? '산타 다시 배정' : '산타 배정하기') + '</button>' +
    '</div>' +
    '<p class="muted">결번(전출·제적)만 적어요. 결석생은 빼지 말고 나중에 링크를 주면 돼요. 결번을 뺀 학생끼리 모두 한 명에게 꼭 쓰고, 한 명에게서 꼭 받아요.' + ((c.skip || []).length ? ' <b>지금 결번: ' + c.skip.join(', ') + '번</b> (명단·편지 목록에서 빠져요)' : '') + '</p>' +
    (assigned ? '<div class="t-tools"><b class="jua">🔁 두 학생 짝 바꾸기</b><select id="swA">' + opts + '</select><select id="swB">' + opts + '</select><button class="small" id="swapBtn">바꾸기</button></div>' +
      '<p class="muted" style="margin:4px 0 0">전학·결석 등으로 맡은 친구를 바꿀 때 써요. 이미 산타 편지를 쓴 학생은 바꿀 수 없어요.</p>' : '') + '</div>';
  h += '</div>';
  h += '<details id="stuList"' + (stuOpen ? ' open' : '') + '><summary class="jua" style="cursor:pointer;font-size:18px;margin-bottom:8px">👥 학생 목록 (번호 · 비밀번호 · 닉네임)</summary>' +
    '<div style="overflow:auto"><table><tr><th>번호</th><th>비밀번호</th><th>닉네임</th><th>산타 대상</th><th>산타 편지</th><th>보낸/받은</th><th></th></tr>' +
    st.map(function (s) {
      return '<tr><td>' + s.no + '</td><td>' + (s.pinSet ? '정함 ✅' : '<span class="muted">아직</span>') + '</td><td>' + (s.kind && s.nick ? '<img class="kind-mini" src="' + BASE + s.kind + '_1' + EXT + '" alt=""> ' : '') + (s.nick ? esc(s.nick) : '<span class="muted">아직</span>') + '</td>' +
        '<td>' + (s.santaFor ? s.santaFor + '번' : '-') + '</td><td>' + (s.santaFor ? (s.wroteSanta ? '✅' : '❌') : '-') + '</td>' +
        '<td>' + s.sent + ' / ' + s.received + '</td>' +
        '<td>' + (s.pinSet ? '<button class="small gray" data-pinreset="' + s.no + '">비밀번호 초기화</button> ' : '') + (s.nick ? '<button class="small gray" data-reset="' + s.no + '">닉네임 초기화</button>' : '') + '</td></tr>';
    }).join('') + '</table></div></details>';
  h += '<h3 style="margin:18px 0 8px">💌 편지 미리 보기</h3>' +
    '<div class="tabs" id="lf">' + [['all', '전체'], ['보류', '보류'], ['수정됨', '고쳐서 다시 냄'], ['santa', '산타 편지만']].map(function (f) {
      return '<button data-f="' + f[0] + '" class="' + (letterFilter === f[0] ? 'sel' : '') + '">' + f[1] + '</button>';
    }).join('') + '</div>';
  var ls = c.letters.filter(function (l) { return letterFilter === 'all' || (letterFilter === 'santa' ? l.isSanta : l.status === letterFilter); });
  h += ls.length ? ls.map(function (l) {
    var badge = l.status === '보류' ? '<span class="badge hold">보류</span>' : l.status === '수정됨' ? '<span class="badge edit">고쳐서 다시 냄</span>' : '<span class="badge ok">정상</span>';
    return '<div class="letter-row' + (l.status === '보류' ? ' hold' : '') + '">' +
      '<div class="row" style="justify-content:space-between;flex-wrap:wrap"><b class="jua">' + l.from + '번 ' + esc(l.fromNick) + ' → ' + l.to + '번 ' + esc(l.toNick) + '</b>' +
      '<span>' + (l.isSanta ? '<span class="badge santa">🎅 산타 편지</span> ' : '') + (l.hung ? '' : '<span class="badge">아직 안 걸음</span> ') + badge + '</span></div>' +
      '<div class="txt">' + esc(l.text) + '</div>' +
      (l.memo ? '<div class="memo-box">보낸 학생에게 보이는 부탁: ' + esc(l.memo) + '</div>' : '') +
      '<div class="row">' + (l.status === '보류'
        ? '<button class="small green" data-ok="' + esc(l.id) + '">괜찮아요 (정상으로)</button>'
        : '<button class="small" data-hold="' + esc(l.id) + '">보류하고 수정 부탁</button>' + (l.status === '수정됨' ? '<button class="small green" data-ok="' + esc(l.id) + '">확인 완료</button>' : '')) +
      '</div></div>';
  }).join('') : '<p class="muted">해당하는 편지가 없어요.</p>';
  $('classPanel').innerHTML = h;
  $('assignBtn').onclick = function () {
    var skip = $('skipInput').value.trim();
    (assigned ? ask('산타를 다시 배정할까요?\n학생들의 “너는 ○번 친구의 산타!”가 모두 바뀌어요.', '다시 배정') : Promise.resolve(true))
      .then(function (ok) { return ok && (!skip || ask('결번 ' + skip + '번을 빼고 배정할까요?\n이 번호는 광장과 친구 목록에서 빠져요.')); })
      .then(function (ok) { if (ok) adminDo('assignSanta', { classId: c.id, skip: skip }, '산타 배정을 마쳤어요! 🎅'); });
  };
  $('boardBtn').onclick = function () { showBoard(c); };
  $('pwBtn').onclick = function () {
    ask('새 반 암호를 넣어 주세요.\n(띄어쓰기 없이 2~12자, 예: 눈사람27)', '바꾸기', c.pw).then(function (v) {
      if (v !== null) adminDo('setClassPw', { classId: c.id, classPw: v }, '반 암호를 바꿨어요.');
    });
  };
  $('santaGo').onclick = function () { S.teacher = true; enterPlaza(); };
  $('fightBtn').onclick = function () { adminDo('setFight', { classId: c.id, on: !c.fight }, c.fight ? '눈싸움을 껐어요. 학생 화면에 곧 반영돼요.' : '눈싸움을 켰어요.'); };
  if ($('swapBtn')) {
    $('swB').selectedIndex = Math.min(1, st.length - 1);
    $('swapBtn').onclick = function () {
      var a = Number($('swA').value), b = Number($('swB').value);
      if (a === b) return toast('서로 다른 두 학생을 골라 주세요.');
      ask(a + '번과 ' + b + '번이 맡은 친구를\n서로 바꿀까요?', '바꾸기').then(function (ok) { if (ok) adminDo('swapSanta', { classId: c.id, a: a, b: b }, '짝을 바꿨어요.'); });
    };
  }
}
$('classTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-cls]'); if (!b) return; S.cls = b.dataset.cls; renderTeacher(); });
$('classPanel').addEventListener('click', function (e) {
  var b;
  if ((b = e.target.closest('[data-f]'))) { letterFilter = b.dataset.f; renderTeacher(); return; }
  if ((b = e.target.closest('[data-hold]'))) {
    var hid = b.dataset.hold;
    ask('학생에게 보여 줄 부탁을 짧게 써 주세요.', '보류하기', '친구가 속상할 수 있는 표현을 고쳐 줄래?').then(function (memo) {
      if (memo !== null) adminDo('setLetterStatus', { id: hid, status: '보류', memo: memo }, '보류했어요. 학생 화면에 부탁이 보여요.');
    }); return;
  }
  if ((b = e.target.closest('[data-ok]'))) { adminDo('setLetterStatus', { id: b.dataset.ok, status: '정상' }, '정상으로 바꿨어요.'); return; }
  if ((b = e.target.closest('[data-pinreset]'))) {
    var pn = Number(b.dataset.pinreset);
    ask(pn + '번 학생의 비밀번호를 지울까요?\n그 번호로 들어와 있던 기기도 나가고,\n학생이 다시 정하게 돼요.', '지우기').then(function (ok) {
      if (ok) adminDo('resetPin', { classId: S.cls, no: pn }, '비밀번호를 지웠어요. 학생이 다시 정하면 돼요.');
    }); return;
  }
  if ((b = e.target.closest('[data-reset]'))) {
    var rn = Number(b.dataset.reset);
    ask(rn + '번 학생의 닉네임을 지울까요?\n학생이 다시 고르게 돼요.', '지우기').then(function (ok) {
      if (ok) adminDo('resetNickname', { classId: S.cls, no: rn }, '닉네임을 지웠어요.');
    });
  }
});
$('addClassBtn').onclick = function () {
  var id = $('newClass').value.trim(), n = Number($('newCount').value);
  if (!id || !n) return toast('반 이름과 학생 수를 넣어 주세요.');
  adminDo('addClass', { classId: id, count: n }).then(function (r) {
    if (!r) return; S.cls = id; $('newClass').value = ''; $('newCount').value = '';
    toast(r.added ? id + '반에 ' + r.added + '명을 만들었어요.' : '추가할 번호가 없었어요.'); renderTeacher();
  });
};
// 선생님 자기 파이어베이스: const firebaseConfig = {...} 를 통째로 붙여 넣어도 읽는다
function parseFbCfg(t) {
  t = String(t || '').trim(); if (!t) return '';
  try { return JSON.stringify(JSON.parse(t)); } catch (e) {}
  var o = {}, m, re = /([A-Za-z]+)\s*:\s*["']([^"']+)["']/g;
  while ((m = re.exec(t))) o[m[1]] = m[2];
  return JSON.stringify(o);
}
$('saveLiveCfg').onclick = function () { adminDo('setLiveCfg', { cfg: parseFbCfg($('liveCfgInput').value) }, $('liveCfgInput').value.trim() ? '내 파이어베이스를 저장했어요. 학생들이 광장에 다시 들어오면 적용돼요.' : '파이어베이스 연결을 끊었어요. 기본 방식으로 돌아가요.').then(function () { $('liveCfgInput').value = ''; }); };
$('saveBoardUrl').onclick = function () { adminDo('setBoardUrl', { boardUrl: $('boardUrlInput').value }, '칠판에 보일 주소를 저장했어요.'); };
$('saveOpenAt').onclick = function () { var v = $('openAtInput').value; if (v) adminDo('setOpenAt', { openAt: v + ':00+09:00' }, '편지 여는 때를 저장했어요.'); };
$('copyUrl').onclick = function () {
  var u = studentUrl();
  (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { toast('주소를 복사했어요.'); }).catch(function () { ask('아래 주소를 복사해 주세요.', '닫기', u); });
};
// 칠판(TV)에 크게 띄우기: 주소 + 반 암호
function showBoard(c) {
  var d = document.createElement('div'); d.className = 'board';
  var qr = '';
  try { var q = qrcode(0, 'M'); q.addData(studentUrl()); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) {}
  d.innerHTML = '<div class="b1">🎅 쉿, 비밀의 산타 · ' + esc(c.id) + '반</div>' +
    '<div class="bwrap">' + (qr ? '<div class="bqr">' + qr + '<div>📱 카메라로 찍어요</div></div>' : '') +
    '<div class="btxt"><div class="b1" style="font-size:3.4vw;color:#c7d2fe;margin:0">반 암호</div>' +
    '<div class="b2">' + esc(c.pw) + '</div>' +
    ((S.admin && S.admin.boardUrl) ? '<div class="b5">' + esc(S.admin.boardUrl) + '</div>' : (qr ? '' : '<div class="b3">' + esc(studentUrl()) + '</div>')) +
    '</div></div>' +
    '<div class="b4">반 암호 → 내 번호 → 나만 아는 숫자 4자리 (처음에 정해요)</div><div class="b3" style="font-size:1.6vw">화면을 누르면 닫혀요</div>';
  d.onclick = function () { d.remove(); };
  $('screens').appendChild(d);
}

/* --- 시작 --- */
function start() {
  if (DEMO) { // 체험판: 가짜 친구들과 혼자
    setupDemoFriends(); me.no = 5; me.nick = '포근한 눈사람';
    ensureImages().then(function () {
      for (var i = 0; i < 10; i++) {
        var y = TREE_TOP + 300 + Math.random() * (TREE_H - 600), hw = treeHalf(y) - 75, ox = TREE_X + (Math.random() * 2 - 1) * hw;
        if (hw > 0 && spotFree(ox, y)) { ornaments.push({ x: ox, y: y, type: ORN_TYPES[i % 6], mine: false, swing: Math.random() * 6 }); friends[i].santaDone = true; }
      }
      $('meTag').innerHTML = '체험판 · ' + me.no + '번<span class="long"> · ' + me.nick + '</span>';
      startGame();
    });
    return;
  }
  var page = CFG.page || new URLSearchParams(location.search).get('page') || '';
  if (page === 'teacher') {
    var pw = tStore.get('santa-pw');
    if (pw) { S.pw = pw; api('adminData', { pw: pw }).then(function (d) { S.admin = d; renderTeacher(); show('v-teacher'); }).catch(function () { openTLogin(); }); }
    else openTLogin();
    return;
  }
  var code = store.get('santa-code');
  if (code) api('login', { code: code }).then(function (r) { S.code = code; afterLogin(r); }).catch(function (e) { store.set('santa-code', ''); show('v-login'); if (code.length > 4) toast('다시 들어와 주세요. 반 암호부터 넣어요.'); });
  else show('v-login');
}
start();
