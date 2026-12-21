<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Field extends Model
{
    use HasUuids;

    protected $fillable = ['name', 'type', 'hourly_rate', 'is_active'];

    protected function casts(): array
    {
        return [
            'hourly_rate' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function bookings()
    {
        return $this->hasMany(Booking::class);
    }
}