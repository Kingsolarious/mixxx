#pragma once

// In-UI Toast Notification System
// Replaces system dialogs with integrated UI notifications

#include <QList>
#include <QMap>
#include <QMutex>
#include <QObject>
#include <QTimer>
#include <memory>

#include "util/parented_ptr.h"

class ToastNotification;
class ToastNotificationWidget;
class QWidget;

// Types of notifications
class ToastNotification {
  public:
    enum Type {
        Info,
        Warning,
        Error,
        Success
    };

    ToastNotification(Type type,
                          const QString& title,
                          const QString& message,
                          const QString& details = QString(),
                          const QString& key = QString());

    Type type() const { return m_type; }
    QString title() const { return m_title; }
    QString message() const { return m_message; }
    QString details() const { return m_details; }
    QString key() const { return m_key; }
    QDateTime timestamp() const { return m_timestamp; }

  private:
    Type m_type;
    QString m_title;
    QString m_message;
    QString m_details;
    QString m_key;
    QDateTime m_timestamp;
};

// Notification system manager
class ToastNotificationSystem : public QObject {
    Q_OBJECT
  public:
    explicit ToastNotificationSystem(QObject* parent = nullptr);
    ~ToastNotificationSystem() override;

    // Show a notification
    void showNotification(std::shared_ptr<ToastNotification> notification);
    
    // Dismiss notification by key
    void dismissNotification(const QString& key);
    
    // Get pending notifications
    QList<std::shared_ptr<ToastNotification>> pendingNotifications() const;
    
    // Set the parent widget for notifications
    void setParentWidget(QWidget* parent);

  signals:
    void notificationDismissed(const QString& key);
    void notificationClicked(const QString& key);

  private slots:
    void onNotificationTimeout(const QString& key);
    void onNotificationClicked(const QString& key);
    void positionNotifications();

  private:
    void createNotificationWidget(std::shared_ptr<ToastNotification> notification);
    void removeNotificationWidget(const QString& key);

    mutable QMutex m_mutex;
    QMap<QString, std::shared_ptr<ToastNotification>> m_notifications;
    QMap<QString, parented_ptr<ToastNotificationWidget>> m_widgets;
    QWidget* m_pParentWidget = nullptr;
    
    // Position offset for stacking notifications
    static constexpr int kNotificationSpacing = 10;
    static constexpr int kDefaultTimeoutMs = 5000;  // 5 seconds for non-critical
};
