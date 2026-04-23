import "." as Skin
import Mixxx 1.0 as Mixxx
import QtQuick 2.12
import "Theme"

Item {
    id: root

    property Mixxx.EffectSlotProxy slot: Mixxx.EffectsManager.getEffectSlot(unitNumber, effectNumber)
    required property int unitNumber
    required property int effectNumber
    property bool expanded: false
    readonly property string group: slot.group
    property real maxSelectorWidth: 300

    height: expanded ? 100 : 50

    Item {
        id: selector

        anchors.left: parent.left
        anchors.top: parent.top
        anchors.bottom: expanded ? parametersView.top : parent.bottom
        width: Math.min(root.width, root.maxSelectorWidth)

        Skin.ControlButton {
            id: effectEnableButton
            anchors.left: parent.left
            anchors.top: parent.top
            anchors.bottom: parent.bottom
            anchors.margins: 5
            width: 40
            group: root.group
            key: "enabled"
            toggleable: true
            text: "ON"
            activeColor: Theme.effectColor
        }

        Skin.ComboBox {
            id: effectSelector
            anchors.top: parent.top
            anchors.bottom: parent.bottom
            anchors.left: effectEnableButton.right
            anchors.right: effectMetaKnob.left
            anchors.margins: 5
            textRole: "display"
            model: Mixxx.EffectsManager.visibleEffectsModel
            onActivated: (index) => {
                const effectId = model.get(index).effectId;
                if (root.slot.effectId != effectId)
                    root.slot.effectId = effectId;
            }
            Component.onCompleted: root.slot.onEffectIdChanged()

            Connections {
                function onEffectIdChanged() {
                    const rowCount = effectSelector.model.rowCount();
                    for (let i = 0; i < rowCount; i++) {
                        if (effectSelector.model.get(i).effectId === root.slot.effectId) {
                            effectSelector.currentIndex = i;
                            break;
                        }
                    }
                }
                target: root.slot
            }
        }

        Skin.ControlMiniKnob {
            id: effectMetaKnob
            anchors.right: parent.right
            anchors.top: parent.top
            anchors.bottom: parent.bottom
            anchors.margins: 5
            arcStart: Knob.ArcStart.Minimum
            width: 40
            group: root.group
            key: "meta"
            color: Theme.effectColor
        }
    }

    ListView {
        id: parametersView
        visible: root.expanded
        anchors.leftMargin: 10
        anchors.top: parent.top
        anchors.left: selector.right
        anchors.right: parent.right
        anchors.bottom: parent.bottom
        clip: true
        spacing: 5
        model: root.slot.parametersModel
        orientation: ListView.Horizontal

        delegate: Item {
            id: parameter

            required property int index
            required property string shortName
            required property string name
            required property string controlKey
            required property int type
            property int number: index + 1
            property string label: shortName ?? name
            property bool isKnob: type == 0
            property bool isButton: type == 1
            property bool isDivision: label === "Division"

            width: 55
            height: 80

            // Parameter name (top)
            Text {
                id: paramLabel
                anchors.top: parent.top
                anchors.horizontalCenter: parent.horizontalCenter
                width: parent.width
                horizontalAlignment: Text.AlignHCenter
                text: {
                    if (parameter.isDivision) {
                        // Dynamic label based on value
                        var v = paramProxy.value;
                        var idx = Math.round(v);
                        if (idx < 0) idx = 0;
                        if (idx > 7) idx = 7;
                        var labels = ["1/32", "1/16", "1/8", "1/4", "1/2", "1 bar", "2 bars", "4 bars"];
                        return labels[idx];
                    }
                    return parameter.label;
                }
                font.pixelSize: 10
                color: parameter.isDivision ? Theme.effectColor : "#cccccc"
            }

            // Control Proxy for reading value
            Mixxx.ControlProxy {
                id: paramProxy
                group: root.group
                key: parameter.controlKey
            }

            // Knob
            Skin.ControlMiniKnob {
                id: parameterKnob
                anchors.top: paramLabel.bottom
                anchors.topMargin: 2
                anchors.horizontalCenter: parent.horizontalCenter
                width: 35
                height: 35
                arcStart: 0
                group: root.group
                key: parameter.controlKey
                color: Theme.effectColor
                visible: parameter.isKnob
            }

            // Static label for non-division knobs
            Text {
                anchors.top: parameterKnob.bottom
                anchors.topMargin: 2
                anchors.horizontalCenter: parent.horizontalCenter
                text: parameter.controlKey
                font.pixelSize: 7
                color: "#666666"
                visible: parameter.isKnob && !parameter.isDivision
            }

            // Button for button parameters
            Skin.ControlButton {
                id: buttonParameterButton
                height: 35
                width: parent.width - 4
                anchors.top: paramLabel.bottom
                anchors.topMargin: 2
                anchors.horizontalCenter: parent.horizontalCenter
                group: root.group
                key: parameter.controlKey
                activeColor: Theme.effectColor
                visible: parameter.isButton
                toggleable: true
                text: "ON"
            }
        }

        populate: Transition {
            NumberAnimation {
                property: "opacity"
                from: 0
                to: 1
                duration: 200
            }
        }
    }
}
