import "." as Skin
import Mixxx 1.0 as Mixxx
import QtQuick 2.12
import "Theme"

Skin.MiniKnob {
    id: root

    property alias group: control.group
    property alias key: control.key
    property var steps: []  // Array of {label: string, value: number}

    value: control.parameter
    onTurned: control.parameter = value

    // Display step label in center of knob
    Text {
        id: stepLabel
        anchors.centerIn: parent
        text: {
            if (!steps || steps.length === 0) return "";
            var currentValue = control.parameter;
            for (var i = 0; i < steps.length; i++) {
                if (Math.abs(steps[i].value - currentValue) < 0.5) {
                    return steps[i].label;
                }
            }
            return "";
        }
        color: "white"
        font.pixelSize: 8
        font.bold: true
        horizontalAlignment: Text.AlignHCenter
        verticalAlignment: Text.AlignVCenter
        visible: text !== ""
        z: 10  // Make sure text is on top
    }

    Mixxx.ControlProxy {
        id: control
    }

    TapHandler {
        onDoubleTapped: control.reset()
    }
}
