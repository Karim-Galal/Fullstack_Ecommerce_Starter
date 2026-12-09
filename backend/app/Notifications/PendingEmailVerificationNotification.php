<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\URL;

class PendingEmailVerificationNotification extends Notification
{
    use Queueable;

    public function __construct(
        public User $user,
        public string $pendingEmail
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject(__('api.email_change_verify_subject'))
            ->line(__('api.email_change_verify_line'))
            ->action(__('api.email_change_verify_action'), $this->verificationUrl())
            ->line(__('api.email_change_verify_ignore'));
    }

    /**
     * The hash is derived from the pending address, so a link issued for a
     * previous pending address can never confirm a newer one.
     */
    private function verificationUrl(): string
    {
        return URL::temporarySignedRoute(
            'account.pending-email.verify',
            Carbon::now()->addMinutes(Config::get('auth.verification.expire', 60)),
            [
                'id' => $this->user->getKey(),
                'hash' => sha1($this->pendingEmail),
            ]
        );
    }
}
