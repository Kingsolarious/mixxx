#include "widget/toastnotification.h"

#include <QApplication>
#include <QDebug>
#include <QHBoxLayout>
#include <QLabel>
#include <QMouseEvent>
#include <QPropertyAnimation>
#include <QPushButton>
#include <QScreen>
#include <QStyle>
#include <QVBoxLayout>

// ToastNotification implementation
ToastNotification::ToastNotification(Type type,
                                               const QString& title,
                                               const QString& message,
                                               const QString& details,
                                               const QString& key)
        : m_type(type),
          m_title(title),
          m_message(message),
          m_details(details),
          m_key(key.isEmpty() ? QString::number(QDateTime::currentMSecsSinceEpoch()) : key),
          m_timestamp(QDateTime::currentDateTime()) {
}

// Notification Widget - the visual representation
class ToastNotificationWidget : public QWidget {
    Q_OBJECT
  public:
    ToastNotificationWidget(std::shared_ptr<ToastNotification> notification,
                                QWidget* parent = nullptr)
            : QWidget(parent, Qt::FramelessWindowHint | Qt::WindowStaysOnTopHint),
              m_notification(notification) {
        setupUI();
        setAttribute(Qt::WA_DeleteOnClose);
        
        // Auto-hide after timeout (except for errors)
        if (notification->type() != ToastNotification::Error) {
            m_hideTimer.singleShot(kDefaultTimeoutMs, this, [this]() {
                emit dismissed(m_notification->key());
                fadeOut();
            });
        }
    }

    QString key() const { return m_notification->key(); }

  signals:
    void dismissed(const QString& key);
    void clicked(const QString& key);

  protected:
    void mousePressEvent(QMouseEvent* event) override {
        if (event->button() == Qt::LeftButton) {
            emit clicked(m_notification->key());
            fadeOut();
        }
    }

  private:
    void setupUI() {
        setFixedSize(400, 100);
        
        // Style based on notification type
        QString bgColor, borderColor, iconText;
        switch (m_notification->type()) {
            case ToastNotification::Warning:
                bgColor = "#FFF3CD";
                borderColor = "#FFC107";
                iconText = "⚠";
                break;
            case ToastNotification::Error:
                bgColor = "#F8D7DA";
                borderColor = "#DC3545";
                iconText = "✕";
                break;
            case ToastNotification::Success:
                bgColor = "#D4EDDA";
                borderColor = "#28A745";
                iconText = "✓";
                break;
            case ToastNotification::Info:
            default:
                bgColor = "#D1ECF1";
                borderColor = "#17A2B8";
                iconText = "ℹ";
                break;
        }
        
        setStyleSheet(QString(
            "ToastNotificationWidget {"
            "  background-color: %1;"
            "  border: 2px solid %2;"
            "  border-radius: 8px;"
            "}"
            "QLabel { color: #212529; }"
            "QLabel#title { font-weight: bold; font-size: 14px; }"
            "QLabel#message { font-size: 12px; }"
            "QLabel#icon { font-size: 20px; }"
        ).arg(bgColor, borderColor));
        
        auto* layout = new QVBoxLayout(this);
        layout->setContentsMargins(15, 10, 15, 10);
        layout->setSpacing(5);
        
        auto* titleLabel = new QLabel(m_notification->title(), this);
        titleLabel->setObjectName("title");
        
        auto* messageLabel = new QLabel(m_notification->message(), this);
        messageLabel->setObjectName("message");
        messageLabel->setWordWrap(true);
        
        // Icon
        auto* iconLabel = new QLabel(iconText, this);
        iconLabel->setObjectName("icon");
        
        // Close button
        auto* closeBtn = new QPushButton("×", this);
        closeBtn->setFixedSize(24, 24);
        closeBtn->setStyleSheet("border: none; font-size: 18px; color: #666; background: transparent;");
        connect(closeBtn, &QPushButton::clicked, this, [this]() {
            emit dismissed(m_notification->key());
            fadeOut();
        });
        
        auto* topLayout = new QHBoxLayout();
        topLayout->addWidget(iconLabel);
        topLayout->addWidget(titleLabel, 1);
        topLayout->addWidget(closeBtn);
        
        layout->addLayout(topLayout);
        layout->addWidget(messageLabel);
    }
    
    void fadeOut() {
        auto* animation = new QPropertyAnimation(this, "windowOpacity");
        animation->setDuration(300);
        animation->setStartValue(1.0);
        animation->setEndValue(0.0);
        connect(animation, &QPropertyAnimation::finished, this, &QWidget::close);
        animation->start();
    }

    std::shared_ptr<ToastNotification> m_notification;
    QTimer m_hideTimer;
    static constexpr int kDefaultTimeoutMs = 5000;
};

// ToastNotificationSystem implementation
ToastNotificationSystem::ToastNotificationSystem(QObject* parent)
        : QObject(parent) {
}

ToastNotificationSystem::~ToastNotificationSystem() = default;

void ToastNotificationSystem::showNotification(
        std::shared_ptr<ToastNotification> notification) {
    QMutexLocker locker(&m_mutex);
    
    // Check if notification with same key already exists
    if (m_notifications.contains(notification->key())) {
        qDebug() << "Notification with key" << notification->key() << "already exists";
        return;
    }
    
    m_notifications[notification->key()] = notification;
    locker.unlock();
    
    // Create widget on main thread
    QMetaObject::invokeMethod(this, [this, notification]() {
        createNotificationWidget(notification);
    }, Qt::QueuedConnection);
}

void ToastNotificationSystem::dismissNotification(const QString& key) {
    QMutexLocker locker(&m_mutex);
    m_notifications.remove(key);
    locker.unlock();
    
    removeNotificationWidget(key);
    emit notificationDismissed(key);
}

QList<std::shared_ptr<ToastNotification>> 
ToastNotificationSystem::pendingNotifications() const {
    QMutexLocker locker(&m_mutex);
    return m_notifications.values();
}

void ToastNotificationSystem::setParentWidget(QWidget* parent) {
    m_pParentWidget = parent;
}

void ToastNotificationSystem::createNotificationWidget(
        std::shared_ptr<ToastNotification> notification) {
    auto* widget = new ToastNotificationWidget(notification, m_pParentWidget);
    m_widgets[notification->key()] = widget;
    
    connect(widget, &ToastNotificationWidget::dismissed,
            this, &ToastNotificationSystem::onNotificationTimeout);
    connect(widget, &ToastNotificationWidget::clicked,
            this, &ToastNotificationSystem::onNotificationClicked);
    
    positionNotifications();
    
    // Fade in animation
    widget->setWindowOpacity(0.0);
    widget->show();
    
    auto* animation = new QPropertyAnimation(widget, "windowOpacity", this);
    animation->setDuration(300);
    animation->setStartValue(0.0);
    animation->setEndValue(1.0);
    animation->start();
}

void ToastNotificationSystem::removeNotificationWidget(const QString& key) {
    if (m_widgets.contains(key)) {
        m_widgets[key]->close();
        m_widgets.remove(key);
        positionNotifications();
    }
}

void ToastNotificationSystem::onNotificationTimeout(const QString& key) {
    m_notifications.remove(key);
    removeNotificationWidget(key);
    emit notificationDismissed(key);
}

void ToastNotificationSystem::onNotificationClicked(const QString& key) {
    emit notificationClicked(key);
    dismissNotification(key);
}

void ToastNotificationSystem::positionNotifications() {
    if (m_widgets.isEmpty()) return;
    
    // Position notifications in top-right corner
    QRect screenRect;
    if (m_pParentWidget) {
        screenRect = m_pParentWidget->geometry();
    } else {
        screenRect = QApplication::primaryScreen()->availableGeometry();
    }
    
    int x = screenRect.right() - 420;  // 400px width + margin
    int y = screenRect.top() + 50;     // Start 50px from top
    
    for (auto it = m_widgets.begin(); it != m_widgets.end(); ++it) {
        it.value()->move(x, y);
        y += it.value()->height() + kNotificationSpacing;
    }
}
