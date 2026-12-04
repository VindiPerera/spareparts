<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PhoneAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    private function admin(): User
    {
        return User::where('role', 'admin')->firstOrFail();
    }

    public function test_guests_cannot_get_the_network_address(): void
    {
        $this->getJson('/phone-access')->assertUnauthorized();
        $this->get('/phone-access')->assertRedirect('/');
    }

    public function test_configured_address_is_used_as_the_qr_code(): void
    {
        config(['app.lan_url' => 'http://192.168.1.20:8020/']);

        $response = $this->actingAs($this->admin())->getJson('/phone-access')->assertOk();

        $response->assertJsonPath('url', 'http://192.168.1.20:8020');
        $this->assertStringStartsWith('<svg', $response->json('svg'));
    }

    public function test_address_already_used_on_the_network_is_shared_as_is(): void
    {
        $this->actingAs($this->admin())
            ->getJson('http://192.168.1.50:8020/phone-access')
            ->assertOk()
            ->assertJsonPath('url', 'http://192.168.1.50:8020');
    }

    public function test_localhost_is_never_shared_with_phones(): void
    {
        $url = $this->actingAs($this->admin())
            ->getJson('http://localhost:8020/phone-access')
            ->assertOk()
            ->json('url');

        if ($url !== null) {
            $this->assertMatchesRegularExpression('#^http://(10|172|192)\.\d+\.\d+\.\d+:8020$#', $url);
        }
    }
}
