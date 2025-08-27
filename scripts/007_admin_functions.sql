-- Admin Functions for BGYCC Platform
-- These functions provide backend support for admin dashboard operations

-- Function to get platform statistics
CREATE OR REPLACE FUNCTION get_platform_stats()
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT json_build_object(
        'total_users', (SELECT COUNT(*) FROM profiles),
        'active_users', (SELECT COUNT(*) FROM profiles WHERE status = 'active'),
        'total_leaders', (SELECT COUNT(*) FROM profiles WHERE is_leader = true),
        'total_reports', (SELECT COUNT(*) FROM reports),
        'reports_today', (SELECT COUNT(*) FROM reports WHERE DATE(created_at) = CURRENT_DATE),
        'users_joined_this_month', (SELECT COUNT(*) FROM profiles WHERE DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE)),
        'average_cycle_completion', (
            SELECT COALESCE(AVG(cycle_number), 0) 
            FROM user_progress 
            WHERE status = 'in_progress'
        )
    ) INTO result;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get user details with progress for admin
CREATE OR REPLACE FUNCTION get_user_details_admin(user_id_param UUID)
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT json_build_object(
        'profile', row_to_json(p.*),
        'progress', row_to_json(up.*),
        'leader', json_build_object('id', l.id, 'full_name', l.full_name, 'email', l.email),
        'total_reports', (SELECT COUNT(*) FROM reports WHERE user_id = user_id_param),
        'last_report_date', (SELECT MAX(created_at) FROM reports WHERE user_id = user_id_param),
        'current_streak', (
            SELECT COUNT(*) 
            FROM reports r
            WHERE r.user_id = user_id_param 
            AND r.created_at >= (
                SELECT COALESCE(MAX(created_at), CURRENT_DATE - INTERVAL '30 days')
                FROM reports 
                WHERE user_id = user_id_param 
                AND created_at < CURRENT_DATE - INTERVAL '1 day'
            )
        )
    ) INTO result
    FROM profiles p
    LEFT JOIN user_progress up ON p.id = up.user_id
    LEFT JOIN profiles l ON p.assigned_leader = l.id
    WHERE p.id = user_id_param;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to promote user to leader
CREATE OR REPLACE FUNCTION promote_to_leader(user_id_param UUID)
RETURNS BOOLEAN AS $$
BEGIN
    UPDATE profiles 
    SET is_leader = true, updated_at = NOW()
    WHERE id = user_id_param;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to promote user to admin
CREATE OR REPLACE FUNCTION promote_to_admin(user_id_param UUID)
RETURNS BOOLEAN AS $$
BEGIN
    UPDATE profiles 
    SET is_admin = true, updated_at = NOW()
    WHERE id = user_id_param;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to reset user progress
CREATE OR REPLACE FUNCTION reset_user_progress(user_id_param UUID)
RETURNS BOOLEAN AS $$
BEGIN
    -- Reset user progress to cycle 1, day 1
    UPDATE user_progress 
    SET 
        cycle_number = 1,
        day_number = 1,
        last_report_at = NULL,
        started_at = NOW(),
        status = 'in_progress',
        updated_at = NOW()
    WHERE user_id = user_id_param;
    
    -- Log the reset action
    INSERT INTO system_logs (action, user_id, details, created_at)
    VALUES ('progress_reset', user_id_param, 'Admin reset user progress', NOW());
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to reassign leader
CREATE OR REPLACE FUNCTION reassign_leader(user_id_param UUID, new_leader_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    -- Update the user's assigned leader
    UPDATE profiles 
    SET assigned_leader = new_leader_id, updated_at = NOW()
    WHERE id = user_id_param;
    
    -- Log the reassignment
    INSERT INTO system_logs (action, user_id, details, created_at)
    VALUES ('leader_reassigned', user_id_param, 
            json_build_object('new_leader_id', new_leader_id)::text, NOW());
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get leader performance stats
CREATE OR REPLACE FUNCTION get_leader_performance()
RETURNS TABLE (
    leader_id UUID,
    leader_name TEXT,
    leader_email TEXT,
    mentee_count BIGINT,
    active_mentees BIGINT,
    total_feedback_given BIGINT,
    avg_response_time_hours NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        l.id as leader_id,
        l.full_name as leader_name,
        l.email as leader_email,
        COUNT(DISTINCT m.id) as mentee_count,
        COUNT(DISTINCT CASE WHEN m.status = 'active' THEN m.id END) as active_mentees,
        COUNT(DISTINCT f.id) as total_feedback_given,
        COALESCE(AVG(EXTRACT(EPOCH FROM (f.created_at - r.created_at)) / 3600), 0) as avg_response_time_hours
    FROM profiles l
    LEFT JOIN profiles m ON l.id = m.assigned_leader
    LEFT JOIN reports r ON m.id = r.user_id
    LEFT JOIN feedbacks f ON r.id = f.report_id AND f.author_id = l.id
    WHERE l.is_leader = true
    GROUP BY l.id, l.full_name, l.email
    ORDER BY mentee_count DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get users with filters
CREATE OR REPLACE FUNCTION get_filtered_users(
    status_filter TEXT DEFAULT NULL,
    is_leader_filter BOOLEAN DEFAULT NULL,
    pathway_filter TEXT DEFAULT NULL,
    inactive_days INTEGER DEFAULT NULL,
    limit_count INTEGER DEFAULT 50,
    offset_count INTEGER DEFAULT 0
)
RETURNS TABLE (
    id UUID,
    email TEXT,
    full_name TEXT,
    is_leader BOOLEAN,
    is_admin BOOLEAN,
    pathway TEXT,
    status TEXT,
    cycle_number INTEGER,
    day_number INTEGER,
    last_report_at TIMESTAMPTZ,
    leader_name TEXT,
    days_since_last_report INTEGER,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id,
        p.email,
        p.full_name,
        p.is_leader,
        p.is_admin,
        p.pathway,
        p.status,
        up.cycle_number,
        up.day_number,
        up.last_report_at,
        l.full_name as leader_name,
        CASE 
            WHEN up.last_report_at IS NULL THEN NULL
            ELSE EXTRACT(DAY FROM (NOW() - up.last_report_at))::INTEGER
        END as days_since_last_report,
        p.created_at
    FROM profiles p
    LEFT JOIN user_progress up ON p.id = up.user_id
    LEFT JOIN profiles l ON p.assigned_leader = l.id
    WHERE 
        (status_filter IS NULL OR p.status = status_filter)
        AND (is_leader_filter IS NULL OR p.is_leader = is_leader_filter)
        AND (pathway_filter IS NULL OR p.pathway = pathway_filter)
        AND (inactive_days IS NULL OR 
             (up.last_report_at IS NOT NULL AND 
              EXTRACT(DAY FROM (NOW() - up.last_report_at)) >= inactive_days))
    ORDER BY p.created_at DESC
    LIMIT limit_count
    OFFSET offset_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get system health metrics
CREATE OR REPLACE FUNCTION get_system_health()
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT json_build_object(
        'database_size', pg_size_pretty(pg_database_size(current_database())),
        'total_tables', (
            SELECT COUNT(*) 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
        ),
        'recent_errors', (
            SELECT COUNT(*) 
            FROM system_logs 
            WHERE action = 'error' 
            AND created_at >= NOW() - INTERVAL '24 hours'
        ),
        'active_sessions', (
            SELECT COUNT(*) 
            FROM profiles 
            WHERE status = 'active' 
            AND updated_at >= NOW() - INTERVAL '1 hour'
        ),
        'reports_last_24h', (
            SELECT COUNT(*) 
            FROM reports 
            WHERE created_at >= NOW() - INTERVAL '24 hours'
        ),
        'storage_usage', (
            SELECT json_build_object(
                'total_files', COUNT(*),
                'total_size_mb', ROUND(SUM(
                    CASE 
                        WHEN audio_url IS NOT NULL THEN 5 -- Estimate 5MB per audio file
                        ELSE 0 
                    END
                )::NUMERIC, 2)
            )
            FROM reports
            WHERE audio_url IS NOT NULL
        )
    ) INTO result;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to export user data (GDPR compliance)
CREATE OR REPLACE FUNCTION export_user_data(user_id_param UUID)
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT json_build_object(
        'profile', (SELECT row_to_json(p.*) FROM profiles p WHERE p.id = user_id_param),
        'progress', (SELECT row_to_json(up.*) FROM user_progress up WHERE up.user_id = user_id_param),
        'reports', (
            SELECT json_agg(row_to_json(r.*)) 
            FROM reports r 
            WHERE r.user_id = user_id_param
        ),
        'feedbacks_received', (
            SELECT json_agg(row_to_json(f.*))
            FROM feedbacks f
            JOIN reports r ON f.report_id = r.id
            WHERE r.user_id = user_id_param
        ),
        'feedbacks_given', (
            SELECT json_agg(row_to_json(f.*))
            FROM feedbacks f
            WHERE f.author_id = user_id_param
        )
    ) INTO result;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create system_logs table if it doesn't exist
CREATE TABLE IF NOT EXISTS system_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action TEXT NOT NULL,
    user_id UUID REFERENCES profiles(id),
    details TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_platform_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_details_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION promote_to_leader(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION promote_to_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION reset_user_progress(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION reassign_leader(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_leader_performance() TO authenticated;
GRANT EXECUTE ON FUNCTION get_filtered_users(TEXT, BOOLEAN, TEXT, INTEGER, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION get_system_health() TO authenticated;
GRANT EXECUTE ON FUNCTION export_user_data(UUID) TO authenticated;

-- RLS policies for system_logs
ALTER TABLE system_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all system logs" ON system_logs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.is_admin = true
        )
    );

CREATE POLICY "System can insert logs" ON system_logs
    FOR INSERT WITH CHECK (true);
